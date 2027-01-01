/** Multimeter and oscilloscope. Leads load the circuit as real ones do. */
import { pointsOf, type Board, type Part } from './circuit.ts';
import { simulate, solve, type Solution } from './solve.ts';

const INPUT_OHMS = 10e6;
export const OPEN = Infinity;

/** A lead may only touch a point that exists on the board. */
function check(board: Board, ...points: string[]) {
  const known = new Set(['gnd', ...board.flatMap(pointsOf)]);
  for (const p of points) if (!known.has(p)) throw new Error(`No point called ${p}`);
}

const loaded = (board: Board, red: string, black: string): Board =>
  [...board, { id: '#meter', type: 'resistor', a: red, b: black, ohms: INPUT_OHMS }];

const across = (s: Solution, red: string, black: string) => (s.volts.get(red) ?? 0) - (s.volts.get(black) ?? 0);

/** Samples of red minus black. With a signal source, whole periods are taken after it settles. */
function samples(board: Board, red: string, black: string): number[] {
  check(board, red, black);
  const circuit = loaded(board, red, black);
  const signal = circuit.find((p) => p.type === 'signal');
  if (!signal || signal.type !== 'signal') return [across(solve(circuit), red, black)];
  const period = 1 / signal.wave.hz, perPeriod = 200, settle = 40, measure = 4;
  return simulate(circuit, (settle + measure) * period, period / perPeriod)
    .slice(-measure * perPeriod)
    .map((s) => across(s, red, black));
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Average, and true RMS of the changing part only, like the DC and AC ranges of a meter. */
export function volts(board: Board, red: string, black = 'gnd'): { dc: number; ac: number } {
  const v = samples(board, red, black), dc = mean(v);
  return { dc, ac: Math.sqrt(mean(v.map((x) => (x - dc) ** 2))) };
}

export const dcVolts = (board: Board, red: string, black = 'gnd') => volts(board, red, black).dc;
export const acVolts = (board: Board, red: string, black = 'gnd') => volts(board, red, black).ac;

/** Power off: sources are lifted out, then the meter applies its own small voltage. */
function probe(board: Board, red: string, black: string, volts: number, series: number) {
  check(board, red, black);
  const off = board.filter((p) => p.type !== 'supply' && p.type !== 'signal');
  const meter: Part[] = [
    { id: '#battery', type: 'supply', plus: '#meter', minus: black, volts, ohms: 0 },
    { id: '#series', type: 'resistor', a: '#meter', b: red, ohms: series },
  ];
  const s = solve([...off, ...meter]);
  return { volts: across(s, red, black), amps: s.amps.get('#battery') ?? 0 };
}

/** The test voltage is 0.2 V, too low to turn a silicon junction on. */
export function ohms(board: Board, red: string, black: string): number {
  const r = probe(board, red, black, 0.2, 100);
  const value = r.volts / r.amps;
  return !(value >= 0) || value > 40e6 ? OPEN : value;
}

/** Forward voltage at about 1 mA, or OPEN when nothing conducts. */
export function diodeTest(board: Board, red: string, black: string): number {
  const v = probe(board, red, black, 3, 2000).volts;
  return v > 2.5 ? OPEN : v;
}

export function beeps(board: Board, red: string, black: string): boolean {
  return ohms(board, red, black) < 30;
}

export interface Trace { point: string; times: number[]; volts: number[] }

/** What the scope shows: each point against ground, after the circuit has settled. */
export function scope(board: Board, points: string[], seconds: number, samplesShown = 500, settleSeconds = 0): Trace[] {
  check(board, ...points);
  const dt = seconds / samplesShown;
  const run = simulate(board, settleSeconds + seconds, dt).slice(-samplesShown);
  return points.map((point) => ({ point, times: run.map((_, i) => i * dt), volts: run.map((s) => s.volts.get(point) ?? 0) }));
}
