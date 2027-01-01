/** The oscilloscope: two periods of the signal at one point against ground. */
import type { Board } from '../engine/circuit.ts';
import { scope } from '../engine/instruments.ts';
import type { Circuit } from './circuits.ts';
import { html, type Markup } from './html.ts';

const SAMPLES = 120;
const waveOf = (board: Board) => board.flatMap((p) => (p.type === 'signal' ? [p.wave] : []))[0];

/** Samples for every test point, rounded to the millivolt. Empty on a board with no signal. */
export function traces(board: Board, circuit: Circuit): Record<string, number[]> {
  const wave = waveOf(circuit.board);
  if (!wave) return {};
  const period = 1 / wave.hz;
  return Object.fromEntries(scope(board, Object.keys(circuit.layout.points), 2 * period, SAMPLES, 40 * period)
    .map((t) => [t.point, t.volts.map((v) => Math.round(v * 1000) / 1000)]));
}

export function scopeScreen(circuit: Circuit, volts: number[] | null, label: string): Markup {
  const wave = waveOf(circuit.board), top = wave.volts + Math.abs(wave.offset);
  // A round number of volts per line, with the source's peak inside the screen.
  const perLine = [0.1, 0.2, 0.5, 1, 2, 5, 10].find((v) => v * 2 >= top * 0.99) ?? 20;
  const perColumn = 1000 / wave.hz / 2;
  const line = volts?.map((v, i) => `${((i / (volts.length - 1)) * 360).toFixed(1)},${(60 - (v / perLine) * 26).toFixed(1)}`).join(' ');
  return html`<figure class="scope"><svg viewBox="0 0 360 120" role="img" aria-label="Oscilloscope trace at the red probe${volts ? `, from ${Math.min(...volts).toFixed(2)} to ${Math.max(...volts).toFixed(2)} volts` : ''}">
      <path d="M0 8H360M0 34H360M0 86H360M0 112H360M90 0V120M180 0V120M270 0V120"/><path class="zero" d="M0 60H360"/>${line ? html`<polyline points="${line}"/>` : ''}</svg>
    <figcaption>Scope on the red probe${label ? ` (${label})` : ''}. ${Number(perColumn.toPrecision(2))} ms and ${perLine} V per line.</figcaption></figure>`;
}
