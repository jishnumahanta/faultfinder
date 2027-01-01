/** A board a teacher shared. Every reading comes from the backend, which never sends the fault. */
import { openBoard, startAttempt, submitAnswer, takeReading } from './backend.ts';
import type { Taken } from './analysis.ts';
import { bench } from './bench.ts';
import { CIRCUITS } from './circuits.ts';
import { header } from './home.ts';
import { html, put, type Markup } from './html.ts';
import { story } from './story.ts';
import { recall, remember } from './store.ts';

interface Saved { attempt: string; student: string; log: Taken[]; traces?: Record<string, number[]> }

export async function shared(root: HTMLElement, code: string, live: () => boolean) {
  const key = `attempt-${code}`;
  const page = (content: Markup) => put(root, html`${header('')}<main class="page" id="stage">${content}</main>`);
  const sorry = (title: string, text: string) => page(html`<h1>${title}</h1><p>${text}</p><p class="row"><a class="button" href="#/practice">Practice boards</a> <a class="button plain" href="#/">Home</a></p>`);
  page(html`<p class="note">Opening the board.</p>`);

  let board;
  try { board = await openBoard(code); } catch (e) { return live() && sorry('This board did not open', (e as Error).message); }
  if (!live()) return;
  const circuit = CIRCUITS.find((c) => c.id === board?.circuit_id);
  if (!board || !circuit) return sorry('No board has this code', `Check the code ${code} with your teacher. It has 8 letters and numbers.`);

  const example = code.toUpperCase() === 'TRYBOARD';
  /** An attempt the server no longer accepts must not be picked up again. */
  const ended = (e: Error & { code?: string }): never => {
    if (e.code === 'no_such_attempt' || e.code === 'already_solved') {
      remember(key, null);
      if (live()) ask(e.message);
    }
    throw e;
  };

  const play = (saved: Saved) => {
    put(root, html`${header('')}<main id="stage"></main>`);
    // OL is stored as null, because JSON has no infinity.
    const log = saved.log.map((r) => ({ ...r, value: r.value ?? Infinity }));
    saved.traces ??= {};
    bench(root.querySelector('#stage')!, {
      circuit, title: board.title, complaint: board.complaint, lit: board.lit, log, traces: saved.traces, hints: false,
      above: html`<p class="who">${saved.student}, ${example ? 'this is an example board with no teacher' : 'your teacher can see each reading and answer'}. <button type="button" class="link" data-restart data-key="restart">Not ${saved.student}?</button></p>`,
      async read(probe) {
        const { value, trace } = await takeReading(saved.attempt, probe).catch(ended);
        saved.log.push({ ...probe, value: value as number });
        if (trace) saved.traces![probe.red] = trace;
        remember(key, saved);
        return { value: value ?? Infinity, trace };
      },
      async answer(answer) {
        const right = await submitAnswer(saved.attempt, answer).catch(ended);
        if (right) remember(key, null);
        return right;
      },
      debrief: (readings) => html`<h2>How you found it</h2>${story(circuit, readings, board.lit)}<p class="row"><a class="button" href="#/practice">More boards to practise</a></p>`,
    });
  };

  const saved = recall<Saved | null>(key, null);
  if (!board.is_open) return sorry(board.title, 'Your teacher has closed this board.');

  const ask = (error = '', name = '') => page(html`<h1>${board.title}</h1><p>${board.complaint}</p>
    <form class="card" data-form="start"><label for="student">Your name</label>
      <input id="student" name="student" required maxlength="40" autocomplete="given-name" value="${name}">
      <p class="quiet">A first name is enough. ${example ? 'This example has no teacher. Attempts older than a day are deleted when the next person starts.' : 'Your teacher will see this name, your readings and your answers.'}</p>
      ${error ? html`<p class="verdict wrong" role="alert">${error}</p>` : ''}
      <button>Start probing</button></form>`);
  if (saved && board.is_open) play(saved); else ask();
  root.onclick = (e) => {
    if (!(e.target as Element).closest('[data-restart]')) return;
    remember(key, null);
    ask();
  };
  root.onsubmit = async (e) => {
    const form = e.target as HTMLFormElement;
    if (form.dataset.form !== 'start') return;
    e.preventDefault();
    const student = String(new FormData(form).get('student')).trim(), button = form.querySelector('button')!;
    button.disabled = true;
    try {
      const fresh: Saved = { attempt: await startAttempt(code, student), student, log: [] };
      remember(key, fresh);
      if (live()) play(fresh);
    } catch (err) { if (live()) ask((err as Error).message, student); }
  };
}
