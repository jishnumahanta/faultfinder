/** Builds a shared board from a circuit and a fault: every reading, every accepted answer. */
import { breakPart, type Fault } from '../engine/faults.ts';
import { solve } from '../engine/solve.ts';
import { accepted, healthyRow, lookup, probes, rowOf, tableOf, type Probe } from './analysis.ts';
import type { NewBoard } from './backend.ts';
import type { Circuit } from './boards.ts';
import { traces } from './scope.ts';
import { differs } from '../engine/puzzle.ts';
import { MODES } from './game.ts';

/** A short straight across a supply would burn a real board, so a teacher is not offered it. */
const safe = (circuit: Circuit, fault: Fault) => [...solve(breakPart(circuit.board, fault)).amps.values()].every((a) => Math.abs(a) < 1);

/** True when some reading differs from a healthy board's, so the fault can be found at all. */
export const findable = (circuit: Circuit, fault: Fault) => {
  const row = rowOf(circuit.id, fault), healthy = healthyRow(circuit.id);
  return probes(circuit.id).some((p) => differs(lookup(circuit.id, row, p), lookup(circuit.id, healthy, p)));
};
export const plantable = (circuit: Circuit) => tableOf(circuit.id).faults.filter((f) => findable(circuit, f) && safe(circuit, f));

export function allReadings(circuit: Circuit, row: number): Record<string, number | null> {
  const points = Object.keys(circuit.layout.points), out: Record<string, number | null> = {};
  for (const { id: mode } of MODES) for (const red of points) for (const black of points) {
    const value = lookup(circuit.id, row, { mode, red, black } as Probe);
    out[`${mode} ${red} ${black}`] = Number.isFinite(value) ? value : null;
  }
  return out;
}

export function boardFor(circuit: Circuit, fault: Fault, title: string, complaint: string): NewBoard {
  const row = rowOf(circuit.id, fault);
  return {
    circuit_id: circuit.id, title, complaint, fault, accepted: accepted(circuit.id, fault),
    readings: allReadings(circuit, row), traces: traces(breakPart(circuit.board, fault), circuit), lit: tableOf(circuit.id).lit[row],
  };
}
