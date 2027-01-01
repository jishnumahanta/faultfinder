/** The guided board in the guide: one fault, found one tap at a time. */
import type { Fault } from '../engine/faults.ts';
import { lookup, rowOf } from './analysis.ts';
import { beep, modeButtons } from './bench.ts';
import { divider as circuit } from './circuits.ts';
import { formatValue, MODES, type Mode } from './game.ts';
import { html, put, raw, say } from './html.ts';
import { schematic } from './schematic.ts';
import { fill, labelOf } from './words.ts';

export const FAULT: Fault = { part: 'R3', kind: 'open' };
interface Step { mode: Mode; red: string; ask: string; learn: string }

/** The black probe stays on GND all the way. */
export const STEPS: Step[] = [
  { mode: 'dcv', red: 'vcc', ask: 'The complaint: B should read {ok dcv b}, but it is far too high. First check the supply. Tap V+ to put the red probe there.',
    learn: '{dcv vcc}. The supply is good, so leave it alone.' },
  { mode: 'dcv', red: 'a', ask: 'Now go to the middle. Tap A. A healthy board reads {ok dcv a} there.',
    learn: '{dcv a}, the same as V+. R1 loses no voltage, so no current flows through it. The path must be broken further down.' },
  { mode: 'dcv', red: 'b', ask: 'Follow the voltage down. Tap B.',
    learn: '{dcv b}. The voltage gets through R2 too, and stops here. Only R3 is left between B and GND.' },
  { mode: 'ohm', red: 'b', ask: 'Now prove it. Choose the resistance setting. The board power goes off, and the meter tests the part itself.',
    learn: '{ohm b gnd} means no path at all. A healthy board reads {ok ohm b gnd} here. R3 is open, and you proved it with four readings.' },
];

export function lesson(root: HTMLElement) {
  let at = 0, done = false, mode: Mode = 'dcv', red: string | null = null, nudge = '';
  const row = rowOf(circuit.id, FAULT), words = (text: string) => fill(circuit, text, FAULT);

  const render = () => {
    const step = STEPS[at], value = red ? lookup(circuit.id, row, { mode, red, black: 'gnd' }) : null, last = at === STEPS.length - 1;
    put(root, html`<section class="lesson" aria-label="Guided board">
      <div class="coach"><p class="who">Step ${at + 1} of ${STEPS.length}</p>
        <p class="ask">${words(done ? step.learn : step.ask)}</p>
        ${nudge ? html`<p class="quiet">${nudge}</p>` : ''}
        ${!done ? '' : last ? html`<p class="row"><a class="button" href="#/practice">Now try one alone</a> <button type="button" class="plain" data-go="again" data-key="go">Do it again</button></p>`
          : html`<p><button type="button" class="button" data-go="next" data-key="go">Next step</button></p>`}</div>
      <div class="sheet">${raw(schematic(circuit, red, 'gnd'))}</div>
      <div class="dmm"><output class="lcd" aria-live="off"><span class="digits">${value === null ? '- - -' : formatValue(mode, value)}</span>
        <span class="lcd-note">${red ? `${labelOf(circuit, red)} to GND` : 'Black is on GND'}. Power ${MODES.find((m) => m.id === mode)!.powered ? 'on' : 'off'}.</span></output>
        ${modeButtons(mode)}</div></section>`);
    if (!done) root.querySelector(step.mode === mode ? `[data-point="${step.red}"]` : `[data-mode="${step.mode}"]`)?.classList.add('target');
  };

  const act = (target: Element) => {
    const el = target.closest<HTMLElement>('[data-point], [data-mode], [data-go]');
    if (!el) return;
    const { point, mode: chosen, go } = el.dataset;
    nudge = '';
    if (go) {
      at = go === 'next' ? at + 1 : 0;
      done = false;
      if (go === 'again') { mode = 'dcv'; red = null; }
      render();
      say(words(STEPS[at].ask));
      // The button is gone, so the keyboard goes to what comes next.
      return root.querySelector<HTMLElement>('.target')?.focus({ preventScroll: true });
    }
    if (point) red = point;
    if (chosen) mode = chosen as Mode;
    if (mode === 'beep' && red && lookup(circuit.id, row, { mode, red, black: 'gnd' }) < 30) beep();
    const step = STEPS[at];
    if (mode === step.mode && red === step.red) done = true;
    else if (!done) nudge = 'You can look around as much as you like. The glowing spot is the next step.';
    render();
    say(words(done ? step.learn : nudge));
  };
  root.onclick = (e) => act(e.target as Element);
  root.onkeydown = (e) => {
    const target = e.target as Element;
    if ((e.key === 'Enter' || e.key === ' ') && target.matches('[data-point]')) { e.preventDefault(); act(target); }
  };
  render();
}
