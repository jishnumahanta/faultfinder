import './style.css';
import { breakPart } from '../engine/faults.ts';
import { scope } from '../engine/instruments.ts';
import { PUZZLES, type Puzzle } from './boards.ts';
import { answersFor, formatValue, isCorrect, KIND_NAMES, measure, MODES, partsOf, type Mode, type Reading } from './game.ts';
import { schematic } from './schematic.ts';

interface State {
  puzzle: Puzzle;
  mode: Mode;
  probe: 'red' | 'black';
  red: string | null;
  black: string | null;
  log: Reading[];
  part: string;
  kind: string;
  verdict: 'right' | 'wrong' | null;
  error: string;
}

const app = document.querySelector<HTMLDivElement>('#app')!;
const solved = new Set<string>();

const start = (puzzle: Puzzle): State =>
  ({ puzzle, mode: 'dcv', probe: 'red', red: null, black: 'gnd', log: [], part: '', kind: '', verdict: null, error: '' });

const fromAddress = () => PUZZLES.find((p) => p.id === location.hash.slice(1)) ?? PUZZLES[0];
let state = start(fromAddress());

const current = () => {
  const { red, black, mode, log } = state;
  return red && black ? log.find((r) => r.mode === mode && r.red === red && r.black === black) : undefined;
};

/** Takes the reading for the present probe positions, once; repeats come from the log. */
function read() {
  const { red, black, mode, puzzle } = state;
  state.error = '';
  if (!red || !black || current()) return;
  try {
    state.log.push(measure(breakPart(puzzle.circuit.board, puzzle.fault), mode, red, black));
  } catch (e) {
    state.error = `The meter could not read this: ${(e as Error).message}`;
  }
}

const labelOf = (point: string) => state.puzzle.circuit.layout.points[point]?.label ?? point;

function screen(): string {
  const { red, black, mode, error } = state;
  const reading = current();
  const info = MODES.find((m) => m.id === mode)!;
  const note = error || (!red || !black ? `Put the ${red ? 'black' : 'red'} probe on a test point.`
    : `${labelOf(red)} to ${labelOf(black)}${reading?.beep ? '. Beep.' : ''}`);
  return `<output class="lcd" aria-live="polite">
      <span class="digits">${reading ? formatValue(mode, reading.value) : '- - -'}</span>
      <span class="lcd-note">${note}</span>
    </output>
    <p class="power">${info.powered ? 'Board power is on.' : 'Board power is off for this test.'}</p>`;
}

/** Red-probe waveform against ground, shown for boards driven by a signal. */
function trace(): string {
  const { puzzle, red } = state;
  if (!puzzle.circuit.board.some((p) => p.type === 'signal')) return '';
  let lines = '';
  if (red) {
    const [t] = scope(breakPart(puzzle.circuit.board, puzzle.fault), [red], 0.002, 200, 0.02);
    lines = `<polyline points="${t.volts.map((v, i) => `${(i / 199) * 360},${60 - v * 48}`).join(' ')}"/>`;
  }
  return `<figure class="scope"><svg viewBox="0 0 360 120" role="img" aria-label="Oscilloscope trace at the red probe">
      <path d="M0 60H360M0 12H360M0 108H360M90 0V120M180 0V120M270 0V120"/>${lines}</svg>
    <figcaption>Scope on the red probe${red ? ` (${labelOf(red)})` : ''}. 0.5 ms and 1 V per line.</figcaption></figure>`;
}

function answerForm(): string {
  const { puzzle, part, kind, verdict, log } = state;
  const board = puzzle.circuit.board;
  const options = (list: [string, string][], chosen: string, blank: string) =>
    `<option value="">${blank}</option>` + list.map(([v, label]) => `<option value="${v}"${v === chosen ? ' selected' : ''}>${label}</option>`).join('');
  const kinds = answersFor(board).filter((a) => a.part === part).map((a) => [a.kind, KIND_NAMES[a.kind]] as [string, string]);
  const next = PUZZLES.find((p) => p.id !== puzzle.id && !solved.has(p.id));
  const result = verdict === 'right'
    ? `<p class="verdict right">Correct. ${part} ${KIND_NAMES[puzzle.fault.kind]}. You took ${log.length} reading${log.length === 1 ? '' : 's'}.
        ${next ? `<a href="#${next.id}">Next board</a>` : 'You have fixed every board.'}</p>`
    : verdict === 'wrong' ? '<p class="verdict wrong">That fault would not give these readings. Keep probing.</p>' : '';
  return `<form class="answer">
    <h2>What is broken?</h2>
    <select name="part" data-key="part" aria-label="Part">${options(partsOf(board).map((p) => [p.id, p.id]), part, 'Choose a part')}</select>
    <select name="kind" data-key="kind" aria-label="What is wrong with it" ${part ? '' : 'disabled'}>${options(kinds, kind, 'What is wrong?')}</select>
    <button data-key="check" ${part && kind && verdict !== 'right' ? '' : 'disabled'}>Check my answer</button>
    <div role="status">${result}</div>
  </form>`;
}

function render() {
  const key = (document.activeElement as HTMLElement | null)?.dataset.key;
  const { puzzle, mode, probe, red, black, log } = state;
  app.innerHTML = `
    <header>
      <h1>Fault Finder</h1>
      <nav aria-label="Boards">${PUZZLES.map((p, i) => `<a href="#${p.id}" data-key="nav-${p.id}" ${p.id === puzzle.id ? 'aria-current="page"' : ''}
        aria-label="Board ${i + 1}: ${p.title}${solved.has(p.id) ? ', solved' : ''}" class="${solved.has(p.id) ? 'done' : ''}">${i + 1}</a>`).join('')}</nav>
    </header>
    <main>
      <section class="bench">
        <h2>${puzzle.title}</h2>
        <p>${puzzle.complaint}</p>
        <div class="sheet">${schematic(puzzle.circuit, red, black)}${trace()}</div>
      </section>
      <section class="meter" aria-label="Multimeter">
        ${screen()}
        <div class="modes" role="group" aria-label="Meter setting">${MODES.map((m) =>
          `<button type="button" data-mode="${m.id}" data-key="mode-${m.id}" aria-pressed="${m.id === mode}">${m.label}</button>`).join('')}</div>
        <div class="probes" role="group" aria-label="Probe to move">
          <button type="button" class="red" data-probe="red" data-key="probe-red" aria-pressed="${probe === 'red'}">Red: ${red ? labelOf(red) : 'off'}</button>
          <button type="button" class="black" data-probe="black" data-key="probe-black" aria-pressed="${probe === 'black'}">Black: ${black ? labelOf(black) : 'off'}</button>
        </div>
        <p class="hint">Choose a probe, then tap a test point to place it.</p>
      </section>
      <section class="notes">
        ${answerForm()}
        <h2>Your readings${log.length ? ` (${log.length})` : ''}</h2>
        ${log.length ? `<ol>${log.map((r) => `<li><span>${MODES.find((m) => m.id === r.mode)!.label}, ${labelOf(r.red)} to ${labelOf(r.black)}</span><b>${formatValue(r.mode, r.value)}</b></li>`).join('')}</ol>`
          : '<p class="empty">Each reading you take is listed here.</p>'}
      </section>
    </main>`;
  if (key) app.querySelector<HTMLElement>(`[data-key="${key}"]`)?.focus();
}

function act(target: Element) {
  const el = target.closest<HTMLElement | SVGElement>('[data-point], [data-mode], [data-probe]');
  if (!el) return;
  const { point, mode, probe } = el.dataset;
  if (point) state[state.probe] = point;
  if (mode) state.mode = mode as Mode;
  if (probe) state.probe = probe as 'red' | 'black';
  read();
  render();
}

app.addEventListener('click', (e) => act(e.target as Element));
app.addEventListener('keydown', (e) => {
  const target = e.target as Element;
  if ((e.key === 'Enter' || e.key === ' ') && target.matches('[data-point]')) {
    e.preventDefault();
    act(target);
  }
});
app.addEventListener('change', (e) => {
  const select = e.target as HTMLSelectElement;
  if (select.name === 'part') Object.assign(state, { part: select.value, kind: '', verdict: null });
  if (select.name === 'kind') Object.assign(state, { kind: select.value, verdict: null });
  render();
});
app.addEventListener('submit', (e) => {
  e.preventDefault();
  const { puzzle, part, kind } = state;
  const right = isCorrect(puzzle.circuit.board, puzzle.fault, { part, kind: kind as typeof puzzle.fault.kind });
  state.verdict = right ? 'right' : 'wrong';
  if (right) solved.add(puzzle.id);
  render();
});
addEventListener('hashchange', () => {
  state = start(fromAddress());
  render();
});

render();
