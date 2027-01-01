/** Choices shown as tiles. They are radio buttons, so a keyboard and a screen reader work as usual. */
import type { Board } from '../engine/circuit.ts';
import type { Fault } from '../engine/faults.ts';
import { html, raw, type Markup, type Piece } from './html.ts';
import { icon } from './schematic.ts';

export interface Choice { value: string; label: Piece }

export const choices = (name: string, legend: string, list: Choice[], chosen: string, off = false): Markup => html`
  <fieldset class="choices ${name}" ${off ? html`disabled` : ''}><legend>${legend}</legend><div>${list.map(({ value, label }) => html`<label>
    <input type="radio" name="${name}" value="${value}" data-key="${name}-${value}" ${value === chosen ? html`checked` : ''}><span>${label}</span></label>`)}</div></fieldset>`;

/** One tile for each part, with the symbol it has on the drawing. */
export const partChoices = (board: Board, ids: string[]): Choice[] =>
  board.filter((p) => ids.includes(p.id)).map((p) => ({ value: p.id, label: html`${raw(icon(p))}<b>${p.id}</b>` }));

const MEANING: Record<Fault['kind'], string> = {
  open: 'No current gets through', short: 'Its ends are joined', 'wrong-value': 'Far too large or too small', leaky: 'It lets a steady current through',
};
/** "is open" becomes a tile that says "Open". */
export const kindLabel = (kind: Fault['kind'], words: string): Markup => {
  const name = words.replace(/^(is|has)( the)? /, '');
  return html`<b>${name[0].toUpperCase()}${name.slice(1)}</b>${name.startsWith('ten times') ? '' : html` <small>${MEANING[kind]}</small>`}`;
};
