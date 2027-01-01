/** The workbench: a circuit, a meter and an answer form. Practice and shared boards both use it. */
import { answersIn, bestProbe, nameOf, suspects, visible, type Probe, type Taken } from './analysis.ts';
import type { Circuit } from './circuits.ts';
import { answersFor, formatValue, KIND_NAMES, MODES, partsOf, type Answer, type Mode } from './game.ts';
import { html, put, raw, say, type Markup } from './html.ts';
import { choices, kindLabel, partChoices } from './pick.ts';
import { schematic } from './schematic.ts';
import { scopeScreen } from './scope.ts';
import { answerText, count, labelOf, probeText } from './words.ts';

export interface Job {
  circuit: Circuit;
  title: string;
  complaint: string;
  lit: string[];
  /** Readings already taken, when a student comes back to a board. */
  log?: Taken[];
  /** Scope traces already seen, by test point. */
  traces?: Record<string, number[]>;
  read(probe: Probe): Promise<{ value: number; trace?: number[] | null }>;
  answer(answer: Answer): Promise<boolean>;
  /** Shown under a correct answer. */
  debrief(log: Taken[], answer: Answer): Markup;
  /** Practice only: a teacher's board gives no hints. */
  hints: boolean;
  /** Told when the student asks for the best next reading. */
  onHint?(): void;
  above?: Markup;
}

let audio: AudioContext | undefined;
export function beep() {
  try {
    audio ??= new AudioContext();
    const tone = audio.createOscillator(), volume = audio.createGain();
    tone.frequency.value = 2000;
    volume.gain.value = 0.05;
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.15);
  } catch { /* No sound on this device. The screen says "Beep" too. */ }
}

/** The dial. A phone shows the short names, so all five settings fit in one row. */
export const modeButtons = (mode: Mode): Markup => html`<div class="modes" role="group" aria-label="Meter setting">${MODES.map((m) =>
  html`<button type="button" data-mode="${m.id}" data-key="mode-${m.id}" aria-pressed="${String(m.id === mode)}"><span class="long">${m.label}</span><span class="short">${m.short}</span></button>`)}</div>`;

export function bench(root: HTMLElement, job: Job) {
  const { circuit } = job;
  const log: Taken[] = [...(job.log ?? [])];
  const s = {
    mode: 'dcv' as Mode, probe: 'red' as 'red' | 'black', red: null as string | null, black: 'gnd' as string | null,
    part: '', kind: '', verdict: null as 'right' | 'wrong' | null, error: '', busy: false, checking: false, hint: false, best: false, fits: false,
  };
  const traces = job.traces ?? {};
  const hasSignal = circuit.board.some((p) => p.type === 'signal');

  const current = () => log.find((r) => r.mode === s.mode && r.red === s.red && r.black === s.black);
  const rows = () => suspects(circuit.id, log, visible(circuit.id, job.lit));

  async function read() {
    const { mode, red, black } = s;
    s.error = '';
    if (!red || !black || s.busy || s.verdict === 'right') return;
    const known = current();
    if (known) {
      if (mode === 'beep' && known.value < 30) beep();
      return;
    }
    s.busy = true;
    render();
    try {
      const { value, trace } = await job.read({ mode, red, black });
      log.push({ mode, red, black, value });
      if (trace) traces[red] = trace;
      if (mode === 'beep' && value < 30) beep();
    } catch (e) {
      s.error = (e as Error).message;
    }
    s.busy = false;
    const got = current();
    say(s.error || (got ? `${formatValue(got.mode, got.value)}, ${probeText(circuit, got)}` : ''));
    // The probes may have moved while the reading was on its way.
    if (!s.error && (s.mode !== mode || s.red !== red || s.black !== black)) return read();
    render();
  }

  function screen(): Markup {
    const reading = current(), { red, black } = s;
    const note = s.error || (!red || !black ? `Put the ${red ? 'black' : 'red'} probe on a test point.`
      : `${labelOf(circuit, red)} to ${labelOf(circuit, black)}${reading && s.mode === 'beep' && reading.value < 30 ? '. Beep.' : ''}`);
    return html`<output class="lcd ${s.error ? 'bad' : ''}" aria-live="off">
        <span class="digits">${reading ? formatValue(s.mode, reading.value) : s.busy ? '. . .' : '- - -'}</span>
        <span class="lcd-note">${note}</span>
      </output>
      <p class="power">${MODES.find((m) => m.id === s.mode)!.powered ? 'Board power is on.' : 'Board power is off for this test.'}</p>`;
  }

  function hint(): Markup | '' {
    if (!job.hints || s.verdict === 'right') return '';
    if (!s.hint) return html`<button type="button" class="plain" data-do="hint" data-key="hint">Need help? Show the suspects</button>`;
    const left = rows(), names = answersIn(circuit.id, left), all = answersIn(circuit.id, visible(circuit.id, job.lit));
    const best = bestProbe(circuit.id, left);
    return html`<section class="suspects">
      <h2>${count(names.length, 'suspect')} left</h2>
      <ul>${all.map((n) => html`<li class="${names.includes(n) ? '' : 'gone'}">${answerText(n)}${names.includes(n) ? '' : html`<span class="sr"> (ruled out)</span>`}</li>`)}</ul>
      ${best ? (s.best ? html`<p>Best next reading: <b>${probeText(circuit, best.probe)}</b>.</p>` : html`<p><button type="button" class="plain" data-do="best" data-key="best">Show the best next reading</button></p>`) : html`<p>${names.length > 1 ? 'No reading can separate these, so any of them is accepted.' : 'Only one fault fits your readings.'}</p>`}
      <button type="button" class="plain" data-do="hint" data-key="hint">Hide this</button>
    </section>`;
  }

  function answerForm(): Markup {
    const solved = s.verdict === 'right', fixed = solved || s.checking;
    const kinds = answersFor(circuit.board).filter((a) => a.part === s.part).map((a) => ({ value: a.kind, label: kindLabel(a.kind, KIND_NAMES[a.kind]) }));
    return html`<form class="answer">
      <h2>What is broken?</h2>
      ${solved ? '' : html`${choices('part', 'Tap the part you suspect', partChoices(circuit.board, partsOf(circuit.board).map((p) => p.id)), s.part, fixed)}
      ${s.part ? choices('kind', `What is wrong with ${s.part}?`, kinds, s.kind, fixed) : ''}
      <button data-key="check" ${s.part && s.kind && !s.busy ? '' : html`disabled`}>Check my answer</button>`}
      <div role="status">${s.verdict === 'wrong' ? html`<p class="verdict wrong" tabindex="-1" data-key="verdict">${s.fits ? 'This fits what you have seen so far, but it is not the fault. Take a reading that tells the remaining suspects apart.' : 'Not this one. Something you have already seen rules it out. Look at your readings again.'}</p>` : ''}
        ${solved ? html`<p class="verdict right" tabindex="-1" data-key="verdict">Correct. ${answerText(`${s.part} ${s.kind}`)}. You took ${count(log.length, 'reading')}.</p>` : ''}</div>
    </form>`;
  }

  function render() {
    const { mode, probe, red, black } = s, solved = s.verdict === 'right';
    const powered = MODES.find((m) => m.id === mode)!.powered;
    put(root, html`<div class="work">
      <section class="bench">
        ${job.above ?? ''}
        <h1>${job.title}</h1>
        <p>${job.complaint}</p>
        <div class="sheet">${raw(schematic(circuit, red, black, powered ? job.lit : []))}
          ${hasSignal ? scopeScreen(circuit, (powered && red && traces[red]) || null, powered ? (red && traces[red] ? labelOf(circuit, red) : '') : 'board power is off') : ''}</div>
      </section>
      <section class="meter" aria-label="Multimeter">
        ${screen()}
        ${modeButtons(mode)}
        <div class="probes" role="group" aria-label="Probe to move">
          ${(['red', 'black'] as const).map((p) => html`<button type="button" class="${p}" data-probe="${p}" data-key="probe-${p}" aria-pressed="${String(probe === p)}">${p === 'red' ? 'Red' : 'Black'}: ${(p === 'red' ? red : black) ? labelOf(circuit, (p === 'red' ? red : black)!) : 'off'}</button>`)}
        </div>
        <p class="hint">Choose a probe, then tap a test point to place it.</p>
      </section>
      <section class="notes">
        ${answerForm()}
        ${solved ? html`<div class="debrief">${job.debrief(log, { part: s.part, kind: s.kind as Answer['kind'] })}</div>` : hint()}
        ${solved ? '' : html`<h2>Your readings${log.length ? ` (${log.length})` : ''}</h2>
        ${log.length ? html`<ol class="log">${log.map((r) => html`<li><span>${probeText(circuit, r)}</span><b>${formatValue(r.mode, r.value)}</b></li>`)}</ol>`
          : html`<p class="empty">Each reading you take is listed here.</p>`}`}
      </section>
    </div>`);
  }

  function act(target: Element) {
    const el = target.closest<HTMLElement>('[data-point], [data-mode], [data-probe], [data-do]');
    if (!el) return;
    const { point, mode, probe } = el.dataset;
    if (el.dataset.do === 'hint') s.hint = !s.hint;
    if (el.dataset.do === 'best') { s.best = true; job.onHint?.(); }
    if (point) s[s.probe] = point;
    if (mode) s.mode = mode as Mode;
    if (probe) s.probe = probe as 'red' | 'black';
    render();
    if (point || mode) void read();
  }

  root.onclick = (e) => act(e.target as Element);
  root.onkeydown = (e) => {
    const target = e.target as Element;
    if ((e.key === 'Enter' || e.key === ' ') && target.matches('[data-point]')) {
      e.preventDefault();
      act(target);
    }
  };
  root.onchange = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name === 'part') Object.assign(s, { part: value, kind: '', verdict: null });
    if (name === 'kind') Object.assign(s, { kind: value, verdict: null });
    render();
  };
  root.onsubmit = async (e) => {
    e.preventDefault();
    if (s.busy) return;
    const answer: Answer = { part: s.part, kind: s.kind as Answer['kind'] };
    s.busy = s.checking = true;
    s.error = '';
    render();
    try {
      s.fits = answersIn(circuit.id, rows()).includes(nameOf(answer));
      s.verdict = (await job.answer(answer)) ? 'right' : 'wrong';
    } catch (err) {
      s.error = (err as Error).message;
    }
    s.busy = s.checking = false;
    render();
    root.querySelector<HTMLElement>('[data-key="verdict"]')?.focus({ preventScroll: true });
    // A probe may have moved while the answer was being checked.
    void read();
  };
  render();
}
