/** An example class with made-up students, so anyone can see the teacher's view with no account and no server. */
import { lookup, rowOf, tableOf, accepted, type Probe } from './analysis.ts';
import type { Attempt, Step } from './backend.ts';
import { PUZZLES } from './boards.ts';
import type { Mode } from './game.ts';
import { header } from './home.ts';
import { html, put } from './html.ts';
import { results } from './results.ts';
import { subnav } from './subnav.ts';

/** "dcv out gnd" takes a reading, "= R1 open" gives an answer. */
const RUNS: [string, string[]][] = [
  ['Mina', ['dcv out gnd', 'dcv base gnd', 'ohm vcc base', '= R1 open']],
  ['Rohan', ['dcv vcc gnd', 'dcv out gnd', '= Q1 open', 'dcv base gnd', 'ohm vcc out', 'ohm vcc base', '= R1 open']],
  ['Priya', ['dcv base gnd', 'ohm vcc base', '= R1 open']],
  ['Dev', ['dcv vcc gnd', 'acv out gnd', 'acv base gnd', 'dcv out gnd', '= R2 short', 'diode base gnd', '= Q1 open', 'dcv vcc base', 'ohm vcc base', '= R1 open']],
  ['Anita', ['beep vcc gnd', 'beep vcc out', 'beep out gnd', 'dcv out gnd', '= Q1 open']],
  ['Farhan', ['dcv out gnd', 'diode base out', 'diode base gnd', 'ohm vcc base', '= R1 open']],
];

export function example(root: HTMLElement) {
  const { circuit, fault, title, complaint } = PUZZLES.find((p) => p.id === 'stuck-high')!;
  const row = rowOf(circuit.id, fault), right = accepted(circuit.id, fault), start = Date.UTC(2027, 0, 1, 4, 30);
  const attempts = RUNS.map(([student, run], n): Attempt => {
    const began = start + n * 9000;
    const time = (i: number) => new Date(began + (i + 1) * (11_000 + n * 2500)).toISOString();
    const steps = run.map((line, i): Step => {
      const [first, second, third] = line.split(' '), blank = { seq: i + 1, mode: null, red: null, black: null, value: null, part: null, fault_kind: null, correct: null, at: time(i) };
      if (first === '=') return { ...blank, kind: 'answer', part: second, fault_kind: third, correct: right.includes(`${second} ${third}`) };
      const probe: Probe = { mode: first as Mode, red: second, black: third }, value = lookup(circuit.id, row, probe);
      return { ...blank, ...probe, kind: 'reading', value: Number.isFinite(value) ? value : null };
    });
    const last = steps.at(-1)!;
    return { id: `example-${n}`, student, started_at: new Date(began).toISOString(), finished_at: last.correct ? last.at : null, steps };
  });
  put(root, html`${header('#/teach')}<main id="stage"></main>`);
  results(root.querySelector('#stage')!).show({
    circuit, attempts,
    board: { id: 'example', code: '', circuit_id: circuit.id, title, complaint, fault, accepted: right, lit: tableOf(circuit.id).lit[row], is_open: false, created_at: '' },
    above: html`${subnav('example')}<p class="who">Example class. The students are made up, and the readings come from the simulator. <a href="#/teach">Plant your own fault</a></p>`,
  });
}
