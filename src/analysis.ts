/**
 * What every fault on every circuit would read at every probe position, worked out ahead of time by
 * scripts/build-tables.ts. Looking readings up keeps the game instant on a slow phone, and lets it
 * say which faults are still possible after each reading.
 */
import type { Fault } from '../engine/faults.ts';
import { differs } from '../engine/puzzle.ts';
import tables from './tables.json' with { type: 'json' };
import type { Answer, Mode } from './game.ts';

export interface Table {
  faults: Fault[];
  /** "dcv a gnd" and so on, naming the columns of `rows`. */
  keys: string[];
  /** One row per fault; the last row is the healthy board. null means OL. */
  rows: (number | null)[][];
  /** The lamps that light, in the same order as `rows`. */
  lit: string[][];
}
export interface Probe { mode: Mode; red: string; black: string }
export interface Taken extends Probe { value: number }

const all = tables as unknown as Record<string, Table>;
const columns = new Map(Object.entries(all).map(([id, t]) => [id, new Map(t.keys.map((k, i) => [k, i]))]));

export const tableOf = (circuit: string) => all[circuit];
export const nameOf = (a: Answer) => `${a.part} ${a.kind}`;
/** Field by field: the database hands a fault back with its keys in another order. */
const sameFault = (a: Fault, b: Fault) => {
  const [x, y] = [a, b] as unknown as Record<string, unknown>[], keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k]);
};
export const rowOf = (circuit: string, fault: Fault) => all[circuit].faults.findIndex((f) => sameFault(f, fault));
export const healthyRow = (circuit: string) => all[circuit].faults.length;

export function lookup(circuit: string, row: number, { mode, red, black }: Probe): number {
  const values = all[circuit].rows[row], cols = columns.get(circuit)!;
  const get = (key: string, sign = 1) => {
    const i = cols.get(key);
    return i === undefined ? undefined : values[i] === null ? Infinity : sign * values[i]!;
  };
  const kind = mode === 'beep' ? 'ohm' : mode;
  const value = red === black ? 0
    // Volts read the same either way round apart from the sign, so each pair is stored once.
    : get(`${kind} ${red} ${black}`) ?? get(`${kind} ${black} ${red}`, kind === 'dcv' ? -1 : 1);
  if (value === undefined) throw new Error(`No reading for ${mode} ${red} ${black}`);
  return value || 0;
}

export const everyFault = (circuit: string) => all[circuit].faults.map((_, i) => i);

/** The rows that light the same lamps. Anyone can see those before touching the board. */
export const visible = (circuit: string, lit: string[]) =>
  everyFault(circuit).filter((r) => all[circuit].lit[r].join() === lit.join());

/** The rows still possible once these readings are known. */
export const suspects = (circuit: string, readings: Taken[], from = everyFault(circuit)) =>
  from.filter((row) => readings.every((r) => !differs(r.value, lookup(circuit, row, r))));

/** Distinct "part kind" answers among rows: a resistor ten times too big or too small is one answer. */
export const answersIn = (circuit: string, rows: number[]) => [...new Set(rows.map((r) => nameOf(all[circuit].faults[r])))];

/** Every probe worth trying, leaving out the continuity test, which is the resistance test with a beep. */
export function probes(circuit: string): Probe[] {
  return all[circuit].keys.map((k) => {
    const [mode, red, black] = k.split(' ');
    return { mode: mode as Mode, red, black };
  });
}

/** Every answer no meter reading could tell apart from this fault. */
export function accepted(circuit: string, fault: Fault): string[] {
  const row = rowOf(circuit, fault);
  const readings = probes(circuit).map((p) => ({ ...p, value: lookup(circuit, row, p) }));
  return answersIn(circuit, suspects(circuit, readings, visible(circuit, all[circuit].lit[row])));
}

/** Volts to ground are the quickest to take and to understand, so another probe must earn its place. */
const effort = (p: Probe) => (p.mode === 'dcv' ? (p.black === 'gnd' ? 0 : 0.5) : p.mode === 'acv' ? 0.5 : 1);

/** The probe that leaves the fewest suspects on average, allowing for effort. Null when none separates them. */
export function bestProbe(circuit: string, rows: number[]): { probe: Probe; left: number } | null {
  let best: { probe: Probe; left: number } | null = null, lowest = Infinity;
  for (const probe of probes(circuit)) {
    const values = rows.map((r) => lookup(circuit, r, probe));
    const left = values.reduce((sum, v) => sum + values.filter((w) => !differs(v, w)).length, 0) / rows.length;
    if (left > rows.length - 1e-9 || left + effort(probe) > lowest - 1e-9) continue;
    lowest = left + effort(probe);
    best = { probe, left };
  }
  return best;
}

/** How many readings it takes to follow the advice from the start until only accepted answers are left. */
export function guided(circuit: string, fault: Fault): number {
  const row = rowOf(circuit, fault), right = accepted(circuit, fault);
  let rows = visible(circuit, all[circuit].lit[row]), count = 0;
  while (!answersIn(circuit, rows).every((a) => right.includes(a))) {
    const best = bestProbe(circuit, rows);
    if (!best) break;
    rows = suspects(circuit, [{ ...best.probe, value: lookup(circuit, row, best.probe) }], rows);
    count++;
  }
  return count;
}

export interface Move { taken: Taken; before: number; after: number; healthy: number; better: Probe | null }

/** Follows a run of readings, counting the answers still possible after each one. */
export function follow(circuit: string, readings: Taken[], lit: string[]): Move[] {
  let rows = visible(circuit, lit);
  return readings.map((taken) => {
    const before = answersIn(circuit, rows).length, best = before > 1 ? bestProbe(circuit, rows) : null;
    const next = suspects(circuit, [taken], rows);
    const split = rows.filter((r) => !differs(lookup(circuit, r, taken), taken.value)).length;
    rows = next;
    const after = answersIn(circuit, rows).length;
    return { taken, before, after, healthy: lookup(circuit, healthyRow(circuit), taken), better: best && best.left < split - 0.5 ? best.probe : null };
  });
}
