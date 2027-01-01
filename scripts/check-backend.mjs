/**
 * Checks the access rules through the Data API as two teachers and a signed-out student.
 * It signs up two test users, so run it on the local stack only: npm run test:backend
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@aws-amplifygen3/backend-client-js';

const { local } = JSON.parse(readFileSync(new URL('../amplify.local.json', import.meta.url), 'utf8'));
const connect = () => createClient(local.endpoint, 'hpk_v1.local');
const password = randomBytes(18).toString('base64');
const emails = [], failures = [];
const check = (name, ok, detail) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail)}`);
};
async function teacher(tag) {
  const client = connect(), email = `check-${tag}-${Date.now()}@example.com`;
  emails.push(email);
  const { error } = await client.auth.signUp.email({ email, password, name: tag });
  if (error) throw new Error(`sign-up: ${error.message}`);
  return client;
}
const board = {
  circuit_id: 'two-lamps', title: 'Check', complaint: 'D1 stays dark.', fault: { part: 'D1', kind: 'open' },
  accepted: ['D1 open'], readings: { 'dcv a gnd': 5, 'ohm a gnd': null }, traces: {}, lit: ['D2'],
};

try {
  const [a, b] = [await teacher('a'), await teacher('b')], student = connect();
  const made = await a.from('boards').insert(board).select('id, code').single();
  check('a teacher can plant a fault', !made.error, made.error);
  const { id, code } = made.data;

  for (const [who, client] of [['a student', student], ['another teacher', b]]) {
    for (const table of ['boards', 'attempts', 'steps']) {
      const r = await client.from(table).select('*');
      check(`${who} reads nothing from ${table}`, !r.data?.length, r.data);
    }
  }
  const shown = await student.rpc('open_board', { p_code: code.toLowerCase() });
  check('a code opens the board in any case', shown.data?.title === 'Check', shown);
  check('opening a board does not give the fault away', !/fault|accepted|readings|owner/.test(JSON.stringify(shown.data)), shown.data);
  check('a wrong code opens nothing', (await student.rpc('open_board', { p_code: 'NOPE' })).data === null);

  const attempt = (await student.rpc('start_attempt', { p_code: code, p_student: ' Mina ' })).data;
  const read = (mode, red, black, who = attempt) => student.rpc('take_reading', { p_attempt: who, p_mode: mode, p_red: red, p_black: black });
  check('a reading comes back', (await read('dcv', 'a', 'gnd')).data?.value === 5);
  const open = await read('ohm', 'a', 'gnd');
  check('an open circuit reads null', !open.error && open.data.value === null, open);
  const bad = await read('dcv', 'x', 'gnd');
  check('an unknown point is refused with its reason', bad.error?.message === 'bad_probe', bad.error);
  check('a made-up attempt is refused', (await read('dcv', 'a', 'gnd', '00000000-0000-4000-8000-000000000000')).error?.message === 'no_such_attempt');
  for (const [name, args] of [['a null', ['dcv', 'a gnd', null]], ['a space', ['dcv', 'a gnd', '']], ['everything in one word', ['dcv a gnd', null, null]]]) {
    check(`a probe with ${name} is refused`, (await read(...args)).error?.message === 'bad_probe');
  }
  check('resistance brings no scope trace, because power is off', open.data?.trace === null, open.data);
  const both = await Promise.all([read('dcv', 'a', 'gnd'), read('dcv', 'a', 'gnd')]);
  check('two taps at once both count', both.every((r) => !r.error) && both[0].data.seq !== both[1].data.seq, both.map((r) => r.error));
  const answer = (part, kind) => student.rpc('submit_answer', { p_attempt: attempt, p_part: part, p_kind: kind });
  check('an answer squeezed into one word is refused', (await answer('D1 open', null)).error?.message === 'bad_answer');
  check('a wrong answer is wrong', (await answer('R1', 'open')).data === false);
  check('the right answer is right', (await answer('D1', 'open')).data === true);
  check('a solved board takes no more readings', (await read('dcv', 'a', 'gnd')).error?.message === 'already_solved');

  const seen = await a.from('attempts').select('student, finished_at, steps(seq, kind, value, correct)').eq('board_id', id).single();
  check('the teacher sees every step', seen.data?.student === 'Mina' && seen.data.steps.length === 6 && !!seen.data.finished_at, seen);
  check('a student cannot write a step directly', !!(await student.from('steps').insert({ attempt_id: attempt, seq: 99, kind: 'answer', correct: true })).error);
  check('a teacher cannot choose the owner', !!(await a.from('boards').insert({ ...board, owner_id: null })).error);
  check('a teacher cannot choose the code', !!(await a.from('boards').insert({ ...board, code: 'MINE' })).error);
  check('another teacher cannot close the board', !(await b.from('boards').update({ is_open: false }).eq('id', id).select('id')).data?.length);
  check('another teacher cannot delete the board', !(await b.from('boards').delete().eq('id', id).select('id')).data?.length);
  const rush = await Promise.all(Array.from({ length: 80 }, () => student.rpc('start_attempt', { p_code: code, p_student: 'Bot' })));
  check('a script cannot fill a class at once', rush.filter((r) => !r.error).length === 59 && rush.some((r) => r.error?.message === 'too_fast'), rush.map((r) => r.error?.message));
  const cleared = await a.from('attempts').delete().eq('board_id', id).select('id');
  check('the teacher can clear every attempt', cleared.data?.length === 60, cleared);
  await a.from('boards').update({ is_open: false }).eq('id', id);
  check('a closed board takes no new students', (await student.rpc('start_attempt', { p_code: code, p_student: 'Late' })).error?.message === 'board_closed');
  check('the teacher can delete the board', (await a.from('boards').delete().eq('id', id).select('id')).data?.length === 1);

  const many = await Promise.all(Array.from({ length: 70 }, () => a.from('boards').insert(board)));
  check('exactly 50 boards fit, even when 70 arrive together', many.filter((r) => !r.error).length === 50, many.filter((r) => r.error).length);
  const example = await student.rpc('open_board', { p_code: 'tryboard' });
  check('the try-it board opens for anyone', example.data?.circuit_id === 'lamp-driver', example);
  const tried = (await student.rpc('start_attempt', { p_code: 'TRYBOARD', p_student: 'Check' })).data;
  const solved = await student.rpc('submit_answer', { p_attempt: tried, p_part: 'R2', p_kind: 'open' });
  check('the try-it board can be solved', solved.data === true, solved);
  check('no teacher can read attempts on the try-it board', !(await a.from('attempts').select('id').eq('id', tried)).data?.length);
  const extra = await a.from('boards').insert(board);
  check('a 51st board is refused', extra.error?.message === 'too_many_boards', extra.error);
} finally {
  // Deleting a user deletes their boards, attempts and steps.
  for (const email of emails) {
    try {
      execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'], { stdio: 'pipe' });
    } catch (e) { console.error(`Could not delete ${email}: ${e.stderr}`); }
  }
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
