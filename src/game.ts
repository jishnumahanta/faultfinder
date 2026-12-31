/** Taking measurements and judging the player's answer. No DOM here, so a server can run it later. */
import { pointsOf, type Board, type Part } from '../engine/circuit.ts';
import { breakPart, type Fault } from '../engine/faults.ts';
import { acVolts, beeps, dcVolts, diodeTest, ohms } from '../engine/instruments.ts';
import { differs, faultsFor, readings } from '../engine/puzzle.ts';

export const MODES = [
  { id: 'dcv', label: 'DC volts', powered: true },
  { id: 'acv', label: 'AC volts', powered: true },
  { id: 'ohm', label: 'Resistance', powered: false },
  { id: 'diode', label: 'Diode test', powered: false },
  { id: 'beep', label: 'Continuity', powered: false },
] as const;

export type Mode = (typeof MODES)[number]['id'];
export interface Reading { mode: Mode; red: string; black: string; value: number; beep: boolean }

export function measure(board: Board, mode: Mode, red: string, black: string): Reading {
  const value = mode === 'dcv' ? dcVolts(board, red, black)
    : mode === 'acv' ? acVolts(board, red, black)
    : mode === 'diode' ? diodeTest(board, red, black)
    : ohms(board, red, black);
  return { mode, red, black, value, beep: mode === 'beep' && beeps(board, red, black) };
}

export function formatValue(mode: Mode, value: number): string {
  if (!Number.isFinite(value)) return 'OL';
  const size = Math.abs(value);
  const show = (v: number, unit: string) => `${Number(v.toPrecision(4))} ${unit}`;
  if (mode === 'ohm' || mode === 'beep') {
    return size >= 1e6 ? show(value / 1e6, 'MΩ') : size >= 1e3 ? show(value / 1e3, 'kΩ') : show(size < 0.005 ? 0 : value, 'Ω');
  }
  if (size < 0.0005) return '0 V';
  return size < 1 ? show(value * 1000, 'mV') : show(value, 'V');
}

export const KIND_NAMES: Record<Fault['kind'], string> = { open: 'is open', short: 'is shorted', 'wrong-value': 'has the wrong value', leaky: 'is leaking' };

export interface Answer { part: string; kind: Fault['kind'] }

export function partsOf(board: Board): Part[] {
  return board.filter((p) => p.type !== 'supply' && p.type !== 'signal');
}

export function answersFor(board: Board): Answer[] {
  const seen = new Set<string>();
  return faultsFor(board).filter((f) => !seen.has(`${f.part} ${f.kind}`) && seen.add(`${f.part} ${f.kind}`));
}

/** Right if the named part and kind could produce exactly what the player can measure. */
export function isCorrect(board: Board, planted: Fault, answer: Answer): boolean {
  if (answer.part === planted.part && answer.kind === planted.kind) return true;
  const target = readings(breakPart(board, planted), board);
  return faultsFor(board)
    .filter((f) => f.part === answer.part && f.kind === answer.kind)
    .some((f) => readings(breakPart(board, f), board).every((v, i) => !differs(v, target[i])));
}

export const testPoints = (board: Board) => [...new Set(board.flatMap(pointsOf))];
