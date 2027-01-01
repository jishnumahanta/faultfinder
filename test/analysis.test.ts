import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { breakPart, type Fault } from '../engine/faults.ts';
import { differs } from '../engine/puzzle.ts';
import { buildTable, keysFor, readingsRow } from '../engine/table.ts';
import { accepted, answersIn, bestProbe, everyFault, follow, lookup, guided, probes, rowOf, suspects, tableOf, type Taken } from '../src/analysis.ts';
import { PUZZLES } from '../src/boards.ts';
import { CIRCUITS } from '../src/circuits.ts';
import { measure, MODES } from '../src/game.ts';
import { allReadings, boardFor, plantable } from '../src/plant.ts';

const hasSignal = (c: (typeof CIRCUITS)[number]) => c.board.some((p) => p.type === 'signal');

for (const c of CIRCUITS) {
  test(`${c.id}: tables.json is up to date (if not, run npm run tables)`, () => {
    const stored = tableOf(c.id);
    assert.deepEqual(stored.keys, keysFor(c.board));
    // A signal board takes seconds to work out in full, so one fault stands for the rest.
    if (!hasSignal(c)) assert.deepEqual(stored, buildTable(c.board));
    else for (const row of [0, stored.faults.length]) {
      assert.deepEqual(stored.rows[row], readingsRow(row < stored.faults.length ? breakPart(c.board, stored.faults[row]) : c.board, c.board));
    }
  });

  test(`${c.id}: every fault a teacher can plant can be narrowed down to the accepted answers`, () => {
    assert.ok(plantable(c).length > 3);
    for (const fault of plantable(c)) {
      const row = rowOf(c.id, fault), right = accepted(c.id, fault);
      assert.ok(right.includes(`${fault.part} ${fault.kind}`));
      let rows = everyFault(c.id), n = 0;
      for (let best = bestProbe(c.id, rows); best && answersIn(c.id, rows).length > right.length; best = bestProbe(c.id, rows)) {
        rows = suspects(c.id, [{ ...best.probe, value: lookup(c.id, row, best.probe) }], rows);
        assert.ok(rows.includes(row), 'the planted fault is never ruled out');
        assert.ok(++n < 10);
      }
      // Each step is the best single one, which is not always the start of the shortest route.
      assert.ok(guided(c.id, fault) <= n + 1, 'seeing the lamps costs one reading at most');
    }
  });
}

test('the meter and the table agree at every probe position, either way round', () => {
  for (const { circuit, fault } of PUZZLES) {
    if (hasSignal(circuit)) continue;
    const board = breakPart(circuit.board, fault), row = rowOf(circuit.id, fault), points = Object.keys(circuit.layout.points);
    for (const { id: mode } of MODES) for (const red of points) for (const black of points) {
      if (red === black) continue;
      const live = measure(board, mode, red, black).value, stored = lookup(circuit.id, row, { mode, red, black });
      assert.ok(live === stored || Math.abs(live - stored) <= 1e-3 * Math.abs(live) + 1e-4, `${circuit.id} ${mode} ${red} ${black}: ${live} or ${stored}`);
    }
  }
});

test('a fault is found again when the database returns its keys in another order', () => {
  for (const { circuit, fault } of PUZZLES) {
    const back = Object.fromEntries(Object.entries(fault).reverse()) as unknown as Fault;
    assert.ok(rowOf(circuit.id, back) >= 0);
    assert.equal(rowOf(circuit.id, back), rowOf(circuit.id, fault));
  }
});

test('a shared board holds every reading and fits the limits in the migration', () => {
  for (const c of CIRCUITS) for (const fault of plantable(c).slice(0, 2)) {
    const board = boardFor(c, fault, 'Title', 'Complaint'), points = Object.keys(c.layout.points).length;
    assert.equal(Object.keys(board.readings).length, 5 * points * points);
    assert.ok(JSON.stringify(board.readings).length < 30_000 && JSON.stringify(board.traces).length < 30_000);
    assert.match(c.id, /^[a-z0-9-]{1,40}$/);
  }
});

test('follow counts what each reading rules out, and points to a better one when it told nothing', () => {
  const { circuit, fault } = PUZZLES.find((p) => p.id === 'stuck-high')!, row = rowOf(circuit.id, fault);
  const take = (mode: Taken['mode'], red: string, black: string): Taken => ({ mode, red, black, value: lookup(circuit.id, row, { mode, red, black }) });
  const moves = follow(circuit.id, [take('acv', 'out', 'gnd'), take('dcv', 'out', 'gnd'), take('dcv', 'out', 'gnd')], []);
  assert.equal(moves[0].before, moves[0].after);
  assert.ok(moves[0].better);
  assert.ok(moves[1].after < moves[1].before);
  assert.equal(moves[2].after, moves[1].after, 'the same reading twice rules out nothing new');
  assert.ok(differs(moves[1].taken.value, moves[1].healthy));
});

test('every probe named in a table can be looked up', () => {
  for (const c of CIRCUITS) for (const p of probes(c.id)) assert.ok(!Number.isNaN(lookup(c.id, 0, p)));
  assert.ok(allReadings(CIRCUITS[0], 0)['dcv vcc gnd'] !== undefined);
});

test('the try-it board in the migration matches its circuit', () => {
  const dir = new URL('../migrations/', import.meta.url), file = readdirSync(dir).find((f) => f.includes('harden_shared_boards'))!;
  const seed = JSON.parse(readFileSync(new URL(file, dir), 'utf8').split('$seed$')[1]);
  const circuit = CIRCUITS.find((c) => c.id === seed.circuit_id)!;
  assert.deepEqual(seed, JSON.parse(JSON.stringify(boardFor(circuit, seed.fault, seed.title, seed.complaint))));
});
