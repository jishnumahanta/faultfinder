import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointsOf } from '../engine/circuit.ts';
import { breakPart } from '../engine/faults.ts';
import { PUZZLES } from '../src/boards.ts';
import { CIRCUITS, type XY } from '../src/circuits.ts';
import { measure, MODES, testPoints, type Mode } from '../src/game.ts';
import { LESSONS } from '../src/lessons.ts';
import { fill } from '../src/words.ts';

const unique = (ids: string[]) => assert.equal(new Set(ids).size, ids.length, ids.join());

test('circuits and puzzles have unique ids, and puzzles go from easy to hard', () => {
  unique(CIRCUITS.map((c) => c.id));
  unique(PUZZLES.map((p) => p.id));
  for (const c of CIRCUITS) assert.match(c.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.equal(CIRCUITS.length, 17);
  assert.equal(PUZZLES.length, 40);
  for (const p of PUZZLES) assert.ok(CIRCUITS.includes(p.circuit), p.id);
  for (const c of CIRCUITS) assert.ok(PUZZLES.some((p) => p.circuit === c), c.id);
  assert.deepEqual(PUZZLES.map((p) => p.level), PUZZLES.map((p) => p.level).sort());
});

test('player text does not give the part away and is written plainly', () => {
  for (const p of PUZZLES) assert.ok(!p.complaint.includes(p.fault.part) && !p.title.includes(p.fault.part), p.id);
  const text = [...CIRCUITS.flatMap((c) => [c.name, c.about]), ...PUZZLES.flatMap((p) => [p.title, p.complaint, p.debrief])];
  for (const line of text) assert.doesNotMatch(line, /[!—]/);
});

// Whether each fault can be found, and is the only answer accepted, is checked in game.test.ts.
const onSegment = ([x, y]: XY, [x1, y1]: XY, [x2, y2]: XY) =>
  (x2 - x1) * (y - y1) === (y2 - y1) * (x - x1) &&
  x >= Math.min(x1, x2) && x <= Math.max(x1, x2) && y >= Math.min(y1, y2) && y <= Math.max(y1, y2);

for (const { id, board, layout } of CIRCUITS) {
  test(`${id}: every node has a labelled point and every part has a place inside the view`, () => {
    assert.ok(Object.keys(layout.points).length <= 6);
    assert.deepEqual(Object.keys(layout.points).sort(), testPoints(board).sort());
    assert.deepEqual(Object.keys(layout.parts).sort(), board.map((p) => p.id).sort());
    for (const part of board) assert.equal(layout.parts[part.id].length, pointsOf(part).length, part.id);
    for (const point of Object.values(layout.points)) assert.ok(point.label);
    const all = [...Object.values(layout.parts).flat(), ...layout.wires.flat(), ...Object.values(layout.points).map((p) => p.at)];
    for (const [x, y] of all) assert.ok(x >= 0 && x <= 360 && y >= 0 && y <= 320, `${x},${y}`);
  });

  test(`${id}: the wires on the drawing join the same pins as the board`, () => {
    const pins = board.flatMap((p) => pointsOf(p).map((node, i) => ({ node, at: layout.parts[p.id][i] })));
    const spots = [...pins, ...Object.entries(layout.points).map(([node, p]) => ({ node, at: p.at }))];
    const segments = layout.wires.flatMap((w) => w.slice(1).map((end, i) => [w[i], end] as const));
    const parent = new Map<string, string>();
    const root = (k: string): string => (parent.has(k) ? root(parent.get(k)!) : k);
    const join = (a: XY, b: XY) => { const x = root(String(a)), y = root(String(b)); if (x !== y) parent.set(x, y); };
    const corners = [...spots.map((s) => s.at), ...layout.wires.flat()];
    for (const [a, b] of segments) {
      join(a, b);
      for (const c of corners) if (onSegment(c, a, b)) join(c, a);
    }
    for (const a of spots) {
      for (const b of spots) assert.equal(root(String(a.at)) === root(String(b.at)), a.node === b.node, `${a.node} at ${a.at}, ${b.node} at ${b.at}`);
    }
  });
}

/** [puzzle or circuit id, field, words in the text, number in base units, good or bad board, mode, red, black] */
type Claim = [string, 'about' | 'complaint' | 'debrief', string, number, 'good' | 'bad', Mode, string, string?];
const OL = Infinity;

const claims: Claim[] = [
  ['voltage-divider', 'about', '6.9 V', 6.9, 'good', 'dcv', 'a'],
  ['voltage-divider', 'about', '2.1 V', 2.1, 'good', 'dcv', 'b'],
  ['two-lamps', 'about', '1.9 V', 1.9, 'good', 'dcv', 'a'],
  ['two-lamps', 'about', '1.9 V', 1.9, 'good', 'dcv', 'b'],
  ['transistor-switch', 'about', '0.7 V', 0.7, 'good', 'dcv', 'base'],
  ['transistor-switch', 'about', '54 mV', 0.054, 'good', 'dcv', 'out'],
  ['low-pass-filter', 'about', '0.71 V AC', 0.71, 'good', 'acv', 'in'],
  ['low-pass-filter', 'about', '0.5 V AC', 0.5, 'good', 'acv', 'out'],
  ['lamp-driver', 'about', '0.7 V', 0.7, 'good', 'dcv', 'base'],
  ['lamp-driver', 'about', '2 V', 2, 'good', 'dcv', 'a'],
  ['lamp-driver', 'about', '71 mV', 0.071, 'good', 'dcv', 'col'],
  ['rectifier', 'about', '6.4 V AC', 6.4, 'good', 'acv', 'in'],
  ['rectifier', 'about', '8 V DC', 8, 'good', 'dcv', 'out'],
  ['rectifier', 'about', '0.22 V AC', 0.22, 'good', 'acv', 'out'],
  ['bridge', 'about', '6.2 V', 6.2, 'good', 'dcv', 'a'],
  ['bridge', 'about', '6.2 V', 6.2, 'good', 'dcv', 'b'],
  ['bridge', 'about', 'almost 0 V', 0, 'good', 'dcv', 'a', 'b'],
  ['backup-supply', 'about', '9 V', 9, 'good', 'dcv', 'main'],
  ['backup-supply', 'about', '6 V', 6, 'good', 'dcv', 'bat'],
  ['backup-supply', 'about', '8.3 V', 8.3, 'good', 'dcv', 'out'],

  ['dark-led', 'debrief', '5 V', 5, 'bad', 'dcv', 'a'],
  ['dark-led', 'debrief', '1.9 V', 1.9, 'bad', 'dcv', 'b'],
  ['dead-tap', 'complaint', 'above 2 V', 2.14, 'good', 'dcv', 'b'],
  ['dead-tap', 'complaint', 'almost nothing', 0, 'bad', 'dcv', 'b'],
  ['dead-tap', 'debrief', '9 V', 9, 'bad', 'dcv', 'a'],
  ['dead-tap', 'debrief', '0 V', 0, 'bad', 'dcv', 'b'],
  ['dead-tap', 'debrief', 'OL', OL, 'bad', 'ohm', 'a', 'b'],
  ['dead-tap', 'debrief', '2.2 kΩ', 2200, 'good', 'ohm', 'a', 'b'],
  ['backup-or', 'complaint', '8.3 V', 8.3, 'good', 'dcv', 'out'],
  ['backup-or', 'debrief', '9 V', 9, 'bad', 'dcv', 'main'],
  ['backup-or', 'debrief', '5.3 V', 5.3, 'bad', 'dcv', 'out'],
  ['stuck-high', 'complaint', 'close to 0 V', 0.054, 'good', 'dcv', 'out'],
  ['stuck-high', 'complaint', 'supply voltage', 5, 'bad', 'dcv', 'out'],
  ['stuck-high', 'debrief', '0 V', 0, 'bad', 'dcv', 'base'],
  ['stuck-high', 'debrief', '0.7 V', 0.7, 'good', 'dcv', 'base'],
  ['stuck-high', 'debrief', '5 V', 5, 'bad', 'dcv', 'vcc'],
  ['stuck-high', 'debrief', 'OL', OL, 'bad', 'ohm', 'vcc', 'base'],
  ['stuck-high', 'debrief', '10 kΩ', 10_000, 'good', 'ohm', 'vcc', 'base'],
  ['stuck-again', 'complaint', 'supply voltage', 5, 'bad', 'dcv', 'out'],
  ['stuck-again', 'debrief', '5 V', 5, 'bad', 'dcv', 'base'],
  ['stuck-again', 'debrief', '0.7 V', 0.7, 'good', 'dcv', 'base'],
  ['low-tap', 'debrief', '2.2 V', 2.2, 'bad', 'dcv', 'a'],
  ['low-tap', 'debrief', '6.9 V', 6.9, 'good', 'dcv', 'a'],
  ['low-tap', 'debrief', '0.68 V', 0.68, 'bad', 'dcv', 'b'],
  ['low-tap', 'debrief', '2.1 V', 2.1, 'good', 'dcv', 'b'],
  ['low-tap', 'debrief', '10 kΩ', 10_000, 'bad', 'ohm', 'vcc', 'a'],
  ['low-tap', 'debrief', '1 kΩ', 1000, 'good', 'ohm', 'vcc', 'a'],
  ['lamp-short', 'debrief', '88 mV', 0.088, 'bad', 'dcv', 'a'],
  ['lamp-short', 'debrief', 'same voltage', 0.088, 'bad', 'dcv', 'col'],
  ['lamp-short', 'debrief', '2 V', 2, 'good', 'dcv', 'a'],
  ['lamp-short', 'debrief', 'almost none', 0, 'bad', 'dcv', 'a', 'col'],
  ['silent-out', 'debrief', '0.71 V AC', 0.71, 'bad', 'acv', 'in'],
  ['silent-out', 'debrief', '0 V AC', 0, 'bad', 'acv', 'out'],
  ['no-dc', 'complaint', '8 V DC', 8, 'good', 'dcv', 'out'],
  ['no-dc', 'complaint', 'almost 0 V', 0, 'bad', 'dcv', 'out'],
  ['no-dc', 'debrief', '0 V DC', 0, 'bad', 'dcv', 'out'],
  ['no-dc', 'debrief', '6.4 V AC', 6.4, 'bad', 'acv', 'out'],
  ['no-dc', 'debrief', 'same AC voltage as IN', 6.4, 'bad', 'acv', 'in'],
  ['dim-lamp', 'debrief', '1.7 V', 1.7, 'bad', 'dcv', 'col'],
  ['dim-lamp', 'debrief', '71 mV', 0.071, 'good', 'dcv', 'col'],
  ['dim-lamp', 'debrief', '0.7 V', 0.7, 'bad', 'dcv', 'base'],
  ['dim-lamp', 'debrief', '100 kΩ', 100_000, 'bad', 'ohm', 'vcc', 'base'],
  ['dim-lamp', 'debrief', '10 kΩ', 10_000, 'good', 'ohm', 'vcc', 'base'],
  ['unbalanced', 'complaint', 'several volts', 4.57, 'bad', 'dcv', 'a', 'b'],
  ['unbalanced', 'debrief', '6.2 V', 6.2, 'bad', 'dcv', 'a'],
  ['unbalanced', 'debrief', '1.6 V', 1.6, 'bad', 'dcv', 'b'],
  ['unbalanced', 'debrief', '1.9 kΩ', 1900, 'bad', 'ohm', 'b', 'gnd'],
  ['unbalanced', 'debrief', '8.3 kΩ', 8300, 'good', 'ohm', 'b', 'gnd'],
  ['more-ripple', 'complaint', 'a little low', 7.36, 'bad', 'dcv', 'out'],
  ['more-ripple', 'debrief', '0.6 V AC', 0.6, 'bad', 'acv', 'out'],
  ['more-ripple', 'debrief', '0.22 V', 0.22, 'good', 'acv', 'out'],
  ['more-ripple', 'debrief', '7.4 V DC', 7.4, 'bad', 'dcv', 'out'],
  ['more-ripple', 'debrief', '8 V', 8, 'good', 'dcv', 'out'],
  ['more-ripple', 'debrief', '3.2 kΩ', 3200, 'bad', 'ohm', 'out', 'gnd'],
  ['more-ripple', 'debrief', '10 kΩ', 10_000, 'good', 'ohm', 'out', 'gnd'],
];

test('the numbers in the text are what the meter shows', () => {
  for (const [id, field, words, want, which, mode, red, black = 'gnd'] of claims) {
    const puzzle = PUZZLES.find((p) => p.id === id);
    const circuit = puzzle?.circuit ?? CIRCUITS.find((c) => c.id === id)!;
    const text = field === 'about' ? circuit.about : puzzle![field];
    assert.ok(text.includes(words), `${id} ${field} does not say "${words}"`);
    const board = which === 'bad' ? breakPart(circuit.board, puzzle!.fault) : circuit.board;
    const got = measure(board, mode, red, black).value;
    const right = want === OL ? got === OL : Math.abs(got - want) <= Math.max(0.01, 0.1 * want);
    assert.ok(right, `${id} ${field} "${words}": the meter shows ${got}`);
  }
});

test('the readings filled into a text name real points, and nothing is left unfilled', () => {
  const texts = [...CIRCUITS.map((c) => ({ c, text: c.about, fault: undefined })), ...PUZZLES.flatMap((p) => [p.complaint, p.debrief].map((text) => ({ c: p.circuit, text, fault: p.fault }))),
    ...LESSONS.flatMap((l) => l.steps.flatMap((s) => (s.kind === 'probe' ? [s.ask, s.learn] : [s.ask, s.why, s.no])).map((text) => ({ c: l.circuit, text, fault: l.fault })))];
  for (const { c, text, fault } of texts) {
    for (const [, mode, red, black = 'gnd'] of text.matchAll(/\{(?:ok )?(\w+) (\w+)(?: (\w+))?\}/g)) {
      assert.ok(MODES.some((m) => m.id === mode) && red !== black && red in c.layout.points && black in c.layout.points, text);
    }
    assert.doesNotMatch(fill(c, text, fault), /[{}]|NaN|undefined/);
  }
});

test('the lessons cover every board once, and each question has its answer among the options', () => {
  assert.deepEqual(LESSONS.flatMap((l) => l.then).sort(), PUZZLES.map((p) => p.id).sort());
  for (const l of LESSONS) {
    for (const s of l.steps) {
      if (s.kind === 'quiz') assert.ok(s.options.includes(s.right), l.id);
      else assert.ok(s.red in l.circuit.layout.points && s.black in l.circuit.layout.points && s.red !== s.black, l.id);
    }
    for (const text of [l.title, l.goal]) assert.doesNotMatch(text, /[!—]/);
  }
});

test('the continuity claims beep', () => {
  for (const [id, red, black] of [['lamp-short', 'a', 'col'], ['silent-out', 'out', 'gnd'], ['no-dc', 'in', 'out'], ['ground-tap', 'a', 'gnd'], ['stage-two-again', 'out', 'gnd']]) {
    const { circuit, fault, debrief } = PUZZLES.find((p) => p.id === id)!;
    assert.match(debrief, /continuity test beeps/);
    assert.ok(measure(breakPart(circuit.board, fault), 'beep', red, black).beep, id);
    assert.ok(!measure(circuit.board, 'beep', red, black).beep, id);
  }
});
