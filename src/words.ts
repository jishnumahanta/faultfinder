/** How faults, probes and readings are put into words. */
import type { Fault } from '../engine/faults.ts';
import type { Probe } from './analysis.ts';
import type { Circuit } from './boards.ts';
import { KIND_NAMES, MODES } from './game.ts';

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
  return `${f.part} is ten times too ${f.factor > 1 ? 'large' : 'small'}`;
}
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : 'over an hour';
}
