/**
 * Modified nodal analysis. Unknowns are the point voltages and the current of each
 * voltage source. Diodes and transistors are solved by Newton iteration; capacitors
 * use a backward-Euler step.
 */
import { pointsOf, type Board, type Wave } from './circuit.ts';
import { solveLinear } from './linear.ts';

const VT = 0.025852;          // thermal voltage at 27 °C
const LEAK = 1e-10;           // every point leaks this much to ground, so loose points still solve
const JUNCTION = { diode: { is: 2.5e-9, n: 1.75 }, led: { is: 1e-18, n: 2.0 }, base: { is: 1e-14, n: 1 } };

export interface Solution { volts: Map<string, number>; /** Current out of each source's plus terminal. */ amps: Map<string, number> }
export interface Step { dt: number; previous: Solution }

export function waveVolts(w: Wave, t: number): number {
  const phase = (t * w.hz) % 1;
  return w.offset + w.volts * (w.shape === 'sine' ? Math.sin(2 * Math.PI * phase) : phase < 0.5 ? 1 : -1);
}

/** Keeps Newton from overshooting the exponential: large rises are taken logarithmically. */
function limit(next: number, last: number, nVt: number, is: number): number {
  const critical = nVt * Math.log(nVt / (Math.SQRT2 * is));
  if (next <= critical || Math.abs(next - last) <= 2 * nVt) return next;
  if (last <= 0) return nVt * Math.log(next / nVt);
  const step = 1 + (next - last) / nVt;
  return step > 0 ? last + nVt * Math.log(step) : critical;
}

export function solve(board: Board, t = 0, step?: Step): Solution {
  const names = [...new Set(board.flatMap(pointsOf))].filter((n) => n !== 'gnd');
  const index = new Map(names.map((n, i) => [n, i]));
  const sources = board.filter((p) => p.type === 'supply' || p.type === 'signal');
  const size = names.length + sources.length;
  const at = (point: string) => index.get(point) ?? -1;
  const junctions = new Map<string, number>();
  let x = new Array<number>(size).fill(0);
  if (step) names.forEach((n, i) => (x[i] = step.previous.volts.get(n) ?? 0));

  // Now and then Newton bounces between two states. It then starts again with leaky points, which are easy to solve,
  // and takes half steps while the leak is brought back down to its real size.
  const stages = [LEAK, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7, 1e-8, 1e-9, LEAK];
  let stage = 0;
  for (let iteration = 0; stage < stages.length; iteration++) {
    if (iteration === (stage ? 2000 : 200)) {
      if (stage) break;
      stage = 1; iteration = 0;
      x.fill(0);
      junctions.clear();
    }
    const A = Array.from({ length: size }, () => new Array<number>(size).fill(0));
    const b = new Array<number>(size).fill(0);
    let limited = false;

    /** Adds current = g·(v(c) − v(d)) flowing out of point a and into point b. */
    const conduct = (a: number, bb: number, c: number, d: number, g: number) => {
      for (const [row, sign] of [[a, 1], [bb, -1]]) {
        if (row < 0) continue;
        if (c >= 0) A[row][c] += sign * g;
        if (d >= 0) A[row][d] -= sign * g;
      }
    };
    /** A fixed current flowing out of point a and into point b. */
    const push = (a: number, bb: number, amps: number) => {
      if (a >= 0) b[a] -= amps;
      if (bb >= 0) b[bb] += amps;
    };
    const resistor = (a: number, bb: number, ohms: number) => conduct(a, bb, a, bb, 1 / ohms);
    /** Linearises a junction from a to k, returning its current and slope at the limited voltage. */
    const junction = (key: string, a: number, k: number, is: number, n: number) => {
      const wanted = (a < 0 ? 0 : x[a]) - (k < 0 ? 0 : x[k]);
      const v = limit(wanted, junctions.get(key) ?? 0, n * VT, is);
      if (Math.abs(v - wanted) > 1e-6) limited = true;
      junctions.set(key, v);
      const e = Math.exp(Math.min(v / (n * VT), 80));
      return { v, i: is * (e - 1), g: (is * e) / (n * VT) };
    };

    for (let i = 0; i < names.length; i++) A[i][i] += stages[stage];

    for (const p of board) {
      if (p.type === 'resistor') resistor(at(p.a), at(p.b), Math.max(p.ohms, 1e-3));
      else if (p.type === 'capacitor') {
        const a = at(p.a), k = at(p.b);
        if (p.leakOhms) resistor(a, k, p.leakOhms);
        if (step) {
          const g = p.farads / step.dt;
          const old = (step.previous.volts.get(p.a) ?? 0) - (step.previous.volts.get(p.b) ?? 0);
          conduct(a, k, a, k, g);
          push(a, k, -g * old);
        }
      } else if (p.type === 'diode' || p.type === 'led') {
        const a = at(p.anode), k = at(p.cathode), { is, n } = JUNCTION[p.type];
        const j = junction(p.id, a, k, is, n);
        conduct(a, k, a, k, j.g);
        push(a, k, j.i - j.g * j.v);
      } else if (p.type === 'npn') {
        // Ebers-Moll, transport form: forward and reverse junctions feeding one transfer current.
        const c = at(p.c), base = at(p.b), e = at(p.e), { is, n } = JUNCTION.base, reverseGain = 2;
        const f = junction(`${p.id}:be`, base, e, is, n), r = junction(`${p.id}:bc`, base, c, is, n);
        conduct(base, e, base, e, f.g / p.gain);
        push(base, e, (f.i - f.g * f.v) / p.gain);
        conduct(base, c, base, c, r.g / reverseGain);
        push(base, c, (r.i - r.g * r.v) / reverseGain);
        conduct(c, e, base, e, f.g);
        conduct(c, e, base, c, -r.g);
        push(c, e, f.i - f.g * f.v - (r.i - r.g * r.v));
      }
    }

    sources.forEach((p, s) => {
      const row = names.length + s, plus = at(p.plus), minus = at(p.minus);
      // x[row] is the current the source drives out of its plus terminal.
      if (plus >= 0) { A[plus][row] -= 1; A[row][plus] += 1; }
      if (minus >= 0) { A[minus][row] += 1; A[row][minus] -= 1; }
      // A real supply sags under load, so a short across it pulls the rail down.
      if (p.type === 'supply') A[row][row] += p.ohms ?? 0.5;
      b[row] = p.type === 'supply' ? p.volts : waveVolts(p.wave, t);
    });

    const next = solveLinear(A, b);
    const moved = next.reduce((max, v, i) => Math.max(max, Math.abs(v - x[i])), 0);
    x = stage ? x.map((v, i) => (v + next[i]) / 2) : next;
    if (!limited && moved < 1e-7) {
      if (stage && stage < stages.length - 1) { stage++; iteration = 0; continue; }
      return {
        volts: new Map([['gnd', 0], ...names.map((n, i) => [n, x[i]] as [string, number])]),
        amps: new Map(sources.map((p, s) => [p.id, x[names.length + s]])),
      };
    }
  }
  throw new Error('The circuit did not settle');
}

/** Voltages over time. Starts from the DC state with capacitors empty of current. */
export function simulate(board: Board, seconds: number, dt: number): Solution[] {
  let previous = solve(board, 0);
  const out = [previous];
  for (let k = 1; k <= Math.round(seconds / dt); k++) out.push((previous = solve(board, k * dt, { dt, previous })));
  return out;
}
