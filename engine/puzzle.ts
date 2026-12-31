/** Which faults a board allows, and whether a player could notice each one with the instruments. */
import { pointsOf, type Board } from './circuit.ts';
import { breakPart, type Fault } from './faults.ts';
import { acVolts, dcVolts, diodeTest, ohms } from './instruments.ts';

export function faultsFor(board: Board): Fault[] {
  return board.flatMap((p): Fault[] => {
    if (p.type === 'supply' || p.type === 'signal') return [];
    const faults: Fault[] = [{ part: p.id, kind: 'open' }, { part: p.id, kind: 'short' }];
    if (p.type === 'resistor' || p.type === 'capacitor' || p.type === 'npn') {
      faults.push({ part: p.id, kind: 'wrong-value', factor: 10 }, { part: p.id, kind: 'wrong-value', factor: 0.1 });
    }
    if (p.type === 'capacitor') faults.push({ part: p.id, kind: 'leaky', ohms: 4700 });
    return faults;
  });
}

/** Every reading a player can take: volts at each point, then power-off tests across each part. */
export function readings(board: Board, layout: Board = board, powerOff = true): number[] {
  const points = [...new Set(layout.flatMap(pointsOf))];
  const pairs = layout
    .filter((p) => p.type !== 'supply' && p.type !== 'signal')
    .flatMap((p) => pointsOf(p).flatMap((a, i, all) => all.slice(i + 1).map((b) => [a, b])));
  const hasSignal = board.some((p) => p.type === 'signal');
  return [
    ...points.flatMap((p) => (hasSignal ? [dcVolts(board, p), acVolts(board, p)] : [dcVolts(board, p)])),
    ...(powerOff ? pairs : []).flatMap(([a, b]) => [ohms(board, a, b), diodeTest(board, a, b), diodeTest(board, b, a)]),
  ];
}

/** A difference a person would trust: more than 5 %, and not just noise around zero. */
export const differs = (a: number, b: number) =>
  a !== b && (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > Math.max(0.02, 0.05 * Math.max(Math.abs(a), Math.abs(b))));

/** The faults that change no reading. A puzzle must not use these. */
export function hiddenFaults(board: Board): Fault[] {
  return faultsFor(board).filter((fault) => {
    // A real meter cannot judge a transistor's gain with the power off, so only voltages count.
    const gain = fault.kind === 'wrong-value' && board.find((p) => p.id === fault.part)?.type === 'npn';
    const healthy = readings(board, board, !gain);
    // Pairs and points come from the healthy board for both, so the lists line up.
    const now = readings(breakPart(board, fault), board, !gain);
    return healthy.every((v, i) => !differs(v, now[i]));
  });
}
