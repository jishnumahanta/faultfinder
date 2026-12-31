import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakPart } from '../engine/faults.ts';
import { hiddenFaults } from '../engine/puzzle.ts';
import { PUZZLES } from '../src/boards.ts';
import { answersFor, formatValue, isCorrect, measure, testPoints } from '../src/game.ts';

for (const puzzle of PUZZLES) {
  const { board, layout } = puzzle.circuit;

  test(`${puzzle.id}: the fault can be found and only it is accepted`, () => {
    const same = (f: { part: string; kind: string }) => f.part === puzzle.fault.part && f.kind === puzzle.fault.kind;
    assert.ok(!hiddenFaults(board).some(same), 'the planted fault changes no reading');
    const accepted = answersFor(board).filter((a) => isCorrect(board, puzzle.fault, a)).map((a) => `${a.part} ${a.kind}`);
    assert.deepEqual(accepted, [`${puzzle.fault.part} ${puzzle.fault.kind}`]);
  });

  test(`${puzzle.id}: every part and test point is on the drawing`, () => {
    assert.deepEqual(Object.keys(layout.parts).sort(), board.map((p) => p.id).sort());
    assert.deepEqual(Object.keys(layout.points).sort(), testPoints(board).sort());
    const broken = breakPart(board, puzzle.fault);
    for (const red of testPoints(board)) assert.ok(!Number.isNaN(measure(broken, 'dcv', red, 'gnd').value));
  });
}

test('readings are written the way a meter shows them', () => {
  assert.equal(formatValue('ohm', Infinity), 'OL');
  assert.equal(formatValue('ohm', 2200), '2.2 kΩ');
  assert.equal(formatValue('dcv', 0.0544), '54.4 mV');
  assert.equal(formatValue('dcv', -5), '-5 V');
  assert.equal(formatValue('dcv', 1e-9), '0 V');
});
