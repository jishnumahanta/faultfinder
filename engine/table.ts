/** Every reading a board can give, for each fault it allows and for the healthy board. */
import { pointsOf, type Board } from './circuit.ts';
import { breakPart, type Fault } from './faults.ts';
import { diodeTest, ohms, volts } from './instruments.ts';
import { faultsFor } from './puzzle.ts';
import { solve } from './solve.ts';

export interface BoardTable { faults: Fault[]; keys: string[]; rows: (number | null)[][]; lit: string[][] }

const round = (v: number) => (Number.isFinite(v) ? Number(v.toPrecision(4)) || 0 : null);

/** Test points in order, ground last, so volts are listed against ground first. */
function pairsOf(board: Board): [string, string][] {
  const points = [...new Set(board.flatMap(pointsOf))].filter((p) => p !== 'gnd');
  return [...points.map((p): [string, string] => [p, 'gnd']), ...points.flatMap((a, i) => points.slice(i + 1).map((b): [string, string] => [a, b]))];
}

/** Lamps carrying at least half a milliamp, which is enough to see. */
function litOn(board: Board, lamps: string[]): string[] {
  if (!lamps.length) return [];
  const { volts } = solve(board);
  return board.flatMap((p) => p.type === 'led' && lamps.includes(p.id)
    && 1e-18 * (Math.exp(((volts.get(p.anode) ?? 0) - (volts.get(p.cathode) ?? 0)) / (2 * 0.025852)) - 1) > 5e-4 ? [p.id] : []);
}

export function readingsRow(board: Board, layout: Board): (number | null)[] {
  const pairs = pairsOf(layout), both = pairs.flatMap(([a, b]): [string, string][] => [[a, b], [b, a]]);
  const live = pairs.map(([a, b]) => volts(board, a, b));
  const hasSignal = layout.some((p) => p.type === 'signal');
  return [
    ...live.map((v) => round(v.dc)),
    ...live.map((v) => (hasSignal ? round(v.ac) : 0)),
    ...both.map(([a, b]) => round(ohms(board, a, b))),
    ...both.map(([a, b]) => round(diodeTest(board, a, b))),
  ];
}

export function keysFor(board: Board): string[] {
  const pairs = pairsOf(board), both = pairs.flatMap(([a, b]) => [[a, b], [b, a]]);
  return [['dcv', pairs], ['acv', pairs], ['ohm', both], ['diode', both]].flatMap(([mode, list]) =>
    (list as string[][]).map(([a, b]) => `${mode} ${a} ${b}`));
}

export function buildTable(board: Board): BoardTable {
  const faults = faultsFor(board), lamps = board.filter((p) => p.type === 'led').map((p) => p.id);
  const boards = [...faults.map((f) => breakPart(board, f)), board];
  return { faults, keys: keysFor(board), rows: boards.map((b) => readingsRow(b, board)), lit: boards.map((b) => litOn(b, lamps)) };
}
