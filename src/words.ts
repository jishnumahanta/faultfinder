/** How faults, probes and readings are put into words. */
import type { Fault } from '../engine/faults.ts';
import { healthyRow, lookup, rowOf, type Probe } from './analysis.ts';
import type { Circuit } from './circuits.ts';
import { formatValue, KIND_NAMES, MODES, type Mode } from './game.ts';

export const labelOf = (c: Circuit, point: string) => c.layout.points[point]?.label ?? point;
export const modeName = (mode: string) => MODES.find((m) => m.id === mode)?.label ?? mode;
export const probeText = (c: Circuit, p: Probe) => `${modeName(p.mode)}, ${labelOf(c, p.red)} to ${labelOf(c, p.black)}`;
/** "R1 open" becomes "R1 is open". */
export function answerText(name: string): string {
  const [part, kind] = name.split(' ');
  return `${part} ${KIND_NAMES[kind as Fault['kind']] ?? kind}`;
}
export function faultText(f: Fault): string {
  if (f.kind !== 'wrong-value') return answerText(`${f.part} ${f.kind}`);
  // A transistor's value is its gain.
  if (f.part.startsWith('Q')) return `${f.part} has ten times too ${f.factor > 1 ? 'much' : 'little'} gain`;
  return `${f.part} is ten times too ${f.factor > 1 ? 'large' : 'small'}`;
}
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : 'over an hour';
}

/** A reading to two figures, as a person would say it. */
export const roughly = (mode: Mode, value: number) =>
  mode !== 'ohm' && mode !== 'beep' && Math.abs(value) < 0.005 ? '0 V' : formatValue(mode, Number.isFinite(value) ? Number(value.toPrecision(2)) : value);
/** Puts real readings into a text: "{dcv a}" is this board's, "{ok ohm a gnd}" a healthy board's. */
export const fill = (c: Circuit, text: string, fault?: Fault) =>
  text.replace(/\{(ok )?(\w+) (\w+)(?: (\w+))?\}/g, (_, ok, mode, red, black = 'gnd') =>
    roughly(mode, lookup(c.id, ok || !fault ? healthyRow(c.id) : rowOf(c.id, fault), { mode, red, black })).replace(' ', '\u00a0'));
