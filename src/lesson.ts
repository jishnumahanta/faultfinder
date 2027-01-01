/** Plays one lesson: tap to probe, answer a question, see why. */
import { lookup, rowOf, healthyRow, tableOf } from './analysis.ts';
import { beep, modeButtons } from './bench.ts';
import { formatValue, MODES, type Mode } from './game.ts';
import { html, put, raw, say } from './html.ts';
import type { Lesson } from './lessons.ts';
import { choices } from './pick.ts';
import { finishLesson } from './progress.ts';
import { schematic } from './schematic.ts';
import { fill, labelOf } from './words.ts';

export function lesson(root: HTMLElement, data: Lesson, after: (done: boolean) => ReturnType<typeof html>) {
  const { circuit, fault, steps } = data;
  let at = 0, done = false, mode: Mode = 'dcv', red: string | null = null, black = 'gnd', nudge = '', picked = '', finished = false;
  const row = fault ? rowOf(circuit.id, fault) : healthyRow(circuit.id), words = (text: string) => fill(circuit, text, fault);

  const render = () => {
    const step = steps[at], last = at === steps.length - 1;
    const value = red ? lookup(circuit.id, row, { mode, red, black }) : null;
    const explain = step.kind === 'probe' ? step.learn : step.why;
    put(root, html`<section class="lesson" aria-label="${data.title}">
      <div class="coach">
        <div class="dots" role="img" aria-label="Step ${at + 1} of ${steps.length}">${steps.map((_, i) => html`<i class="${i < at || finished ? 'done' : i === at ? 'now' : ''}"></i>`)}</div>
        <p class="ask">${words(step.ask)}</p>
        ${step.kind === 'quiz' ? choices('quiz', 'Your answer', step.options.map((o) => ({ value: o, label: o })), picked, done) : ''}
        ${step.kind === 'quiz' && !done ? html`<p><button type="button" class="button" data-go="check" data-key="check" ${picked ? '' : html`disabled`}>Check</button></p>` : ''}
        ${done ? html`<p class="verdict right">${step.kind === 'quiz' ? 'Right. ' : ''}${words(explain)}</p>` : nudge ? html`<p class="verdict wrong">${nudge}</p>` : ''}
        ${!done || finished ? '' : html`<p><button type="button" class="button" data-go="${last ? 'finish' : 'next'}" data-key="go">${last ? 'Finish the lesson' : 'Next step'}</button></p>`}
        ${finished ? after(true) : ''}</div>
      <div class="sheet">${raw(schematic(circuit, red, black, MODES.find((m) => m.id === mode)!.powered ? tableOf(circuit.id).lit[row] : []))}</div>
      <div class="dmm"><output class="lcd" aria-live="off"><span class="digits">${value === null ? '- - -' : formatValue(mode, value)}</span>
        <span class="lcd-note">${red ? `${labelOf(circuit, red)} to ${labelOf(circuit, black)}` : `Black is on ${labelOf(circuit, black)}`}. Power ${MODES.find((m) => m.id === mode)!.powered ? 'on' : 'off'}.</span></output>
        ${modeButtons(mode)}</div></section>`);
    if (!done && step.kind === 'probe') root.querySelector(step.mode === mode ? `[data-point="${step.red}"]` : `[data-mode="${step.mode}"]`)?.classList.add('target');
  };

  /** A new step may move the black probe. */
  const enter = () => {
    const step = steps[at];
    done = false; nudge = ''; picked = '';
    if (step.kind === 'probe' && step.black !== black) { black = step.black; red = null; }
  };

  const act = (target: Element) => {
    const el = target.closest<HTMLElement>('[data-point], [data-mode], [data-go]');
    if (!el) return;
    const { point, mode: chosen, go } = el.dataset;
    if (go === 'next') {
      at++; enter(); render(); say(words(steps[at].ask));
      return root.querySelector<HTMLElement>('.target, input[name="quiz"]')?.focus({ preventScroll: true });
    }
    if (go === 'finish') {
      finished = true; finishLesson(data.id); render();
      root.querySelector<HTMLElement>('.after h2')?.focus({ preventScroll: true });
      return say('Lesson finished.');
    }
    if (go === 'check') {
      const step = steps[at];
      if (step.kind !== 'quiz') return;
      done = picked === step.right;
      nudge = done ? '' : `Not quite. ${words(step.no)}`;
      render();
      root.querySelector<HTMLElement>(done ? '[data-key="go"]' : '[data-key="check"]')?.focus({ preventScroll: true });
      return say(done ? words(step.why) : nudge);
    }
    if (point) red = point;
    if (chosen) mode = chosen as Mode;
    if (mode === 'beep' && red && lookup(circuit.id, row, { mode, red, black }) < 30) beep();
    const step = steps[at];
    if (step.kind === 'probe' && mode === step.mode && red === step.red) done = true;
    else if (!done && step.kind === 'probe') nudge = 'Look around as much as you like. The glowing spot is the next step.';
    render();
    say(words(done ? (step.kind === 'probe' ? step.learn : step.why) : nudge));
  };
  root.onclick = (e) => act(e.target as Element);
  root.onkeydown = (e) => {
    const target = e.target as Element;
    if ((e.key === 'Enter' || e.key === ' ') && target.matches('[data-point]')) { e.preventDefault(); act(target); }
  };
  root.onchange = (e) => {
    const step = steps[at], { value } = e.target as HTMLInputElement;
    if (step.kind !== 'quiz') return;
    picked = value;
    nudge = '';
    render();
    root.querySelector<HTMLElement>(`input[name="quiz"][value="${CSS.escape(value)}"]`)?.focus({ preventScroll: true });
  };
  enter();
  render();
}
