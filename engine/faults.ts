import { pointsOf, type Board, type Part } from './circuit.ts';

export type Fault =
  | { part: string; kind: 'open' }
  | { part: string; kind: 'short' }
  | { part: string; kind: 'wrong-value'; factor: number }
  | { part: string; kind: 'leaky'; ohms: number };

/** Returns a new board with one part broken. The original board is left alone. */
export function breakPart(board: Board, fault: Fault): Board {
  const target = board.find((p) => p.id === fault.part);
  if (!target) throw new Error(`No part called ${fault.part}`);
  if (target.type === 'supply' || target.type === 'signal') throw new Error('Sources cannot be broken yet');
  const bridge = (a: string, b: string, ohms = 0.05, id = target.id): Part => ({ id, type: 'resistor', a, b, ohms });
  // An open part stays as an enormous resistance, so its points can still be probed.
  const GONE = 1e15;
  let broken: Part[];
  if (fault.kind === 'open') {
    const [first, second, third] = pointsOf(target);
    broken = [bridge(first, second, GONE)];
    if (third) broken.push(bridge(second, third, GONE, `${target.id}#2`));
  }
  else if (fault.kind === 'short') {
    // A shorted transistor conducts from collector to emitter; its base is left unconnected.
    const points = pointsOf(target);
    broken = [bridge(points[0], points[points.length - 1])];
    if (target.type === 'npn') broken.push(bridge(target.b, target.e, GONE, `${target.id}#2`));
  } else if (fault.kind === 'leaky') {
    if (target.type !== 'capacitor') throw new Error('Only a capacitor can be leaky');
    broken = [{ ...target, leakOhms: fault.ohms }];
  } else if (target.type === 'resistor') broken = [{ ...target, ohms: target.ohms * fault.factor }];
  else if (target.type === 'capacitor') broken = [{ ...target, farads: target.farads * fault.factor }];
  else if (target.type === 'npn') broken = [{ ...target, gain: target.gain * fault.factor }];
  else throw new Error(`A ${target.type} has no value to change`);
  return board.flatMap((p) => (p === target ? broken : [p]));
}
