import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Board } from '../engine/circuit.ts';
import { solve, simulate } from '../engine/solve.ts';
import { breakPart } from '../engine/faults.ts';
import { faultsFor, hiddenFaults, readings } from '../engine/puzzle.ts';
import { acVolts, beeps, dcVolts, diodeTest, ohms, OPEN, scope } from '../engine/instruments.ts';

const near = (got: number, want: number, within: number, label = '') =>
  assert.ok(Math.abs(got - want) <= within, `${label} got ${got}, want ${want} ± ${within}`);

const divider: Board = [
  { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5, ohms: 0 },
  { id: 'R1', type: 'resistor', a: 'vcc', b: 'mid', ohms: 1000 },
  { id: 'R2', type: 'resistor', a: 'mid', b: 'gnd', ohms: 1000 },
];

test('a divider reads half, with the meter loading it slightly', () => {
  near(dcVolts(divider, 'mid'), 5 * (1 / (2 + 1000 / 10e6)), 1e-6);
  near(solve(divider).amps.get('V1')!, 2.5e-3, 1e-8, 'supply current');
});

test('each resistor fault gives the reading a hand calculation gives', () => {
  near(dcVolts(breakPart(divider, { part: 'R1', kind: 'open' }), 'mid'), 0, 1e-6, 'open R1');
  near(dcVolts(breakPart(divider, { part: 'R2', kind: 'open' }), 'mid'), 5, 2e-3, 'open R2');
  near(dcVolts(breakPart(divider, { part: 'R2', kind: 'short' }), 'mid'), 0, 1e-3, 'short R2');
  near(dcVolts(breakPart(divider, { part: 'R2', kind: 'wrong-value', factor: 10 }), 'mid'), 5 * 10 / 11, 2e-3, 'R2 ten times');
  assert.equal(divider.length, 3, 'the original board is unchanged');
});

test('ohms with power off', () => {
  near(ohms(divider, 'mid', 'gnd'), 1000, 0.01);
  assert.equal(ohms(breakPart(divider, { part: 'R2', kind: 'open' }), 'mid', 'gnd'), OPEN);
  assert.ok(beeps(breakPart(divider, { part: 'R2', kind: 'short' }), 'mid', 'gnd'));
  assert.ok(!beeps(divider, 'mid', 'gnd'));
});

test('random series and parallel resistors match the formulas', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) {
    const [a, b, c] = [0, 0, 0].map(() => 10 ** (1 + random() * 4));
    const net: Board = [
      { id: 'A', type: 'resistor', a: 'p', b: 'q', ohms: a },
      { id: 'B', type: 'resistor', a: 'q', b: 'gnd', ohms: b },
      { id: 'C', type: 'resistor', a: 'q', b: 'gnd', ohms: c },
    ];
    const want = a + (b * c) / (b + c);
    near(ohms(net, 'p', 'gnd'), want, want * 1e-4, `case ${k}`);
  }
});

const lamp: Board = [
  { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
  { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 330 },
  { id: 'D1', type: 'led', anode: 'a', cathode: 'gnd' },
];

test('an LED takes its forward voltage and the resistor takes the rest', () => {
  const v = solve(lamp).volts.get('a')!, amps = solve(lamp).amps.get('V1')!;
  assert.ok(v > 1.6 && v < 2.2, `LED drop ${v}`);
  near(amps, (solve(lamp).volts.get('vcc')! - v) / 330, 1e-7, 'current law');
  near(dcVolts(breakPart(lamp, { part: 'D1', kind: 'open' }), 'a'), 5, 1e-3, 'open LED');
});

test('diode test: forward, reverse and faults', () => {
  const d: Board = [{ id: 'D1', type: 'diode', anode: 'a', cathode: 'gnd' }];
  const forward = diodeTest(d, 'a', 'gnd');
  assert.ok(forward > 0.45 && forward < 0.75, `forward ${forward}`);
  assert.equal(diodeTest(d, 'gnd', 'a'), OPEN);
  near(diodeTest(breakPart(d, { part: 'D1', kind: 'short' }), 'a', 'gnd'), 0, 1e-3);
});

const transistorSwitch: Board = [
  { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
  { id: 'RB', type: 'resistor', a: 'vcc', b: 'base', ohms: 10_000 },
  { id: 'RC', type: 'resistor', a: 'vcc', b: 'col', ohms: 1000 },
  { id: 'Q1', type: 'npn', c: 'col', b: 'base', e: 'gnd', gain: 100 },
];

test('a transistor switch saturates, and its faults show', () => {
  assert.ok(dcVolts(transistorSwitch, 'col') < 0.3);
  near(dcVolts(transistorSwitch, 'base'), 0.7, 0.1);
  near(dcVolts(breakPart(transistorSwitch, { part: 'RB', kind: 'open' }), 'col'), 5, 2e-3, 'no base drive');
  near(dcVolts(breakPart(transistorSwitch, { part: 'Q1', kind: 'short' }), 'col'), 0, 1e-3, 'shorted');
});

test('in its linear region the transistor multiplies base current by its gain', () => {
  const amp = breakPart(transistorSwitch, { part: 'RB', kind: 'wrong-value', factor: 100 });
  const s = solve(amp);
  const ib = (5 - s.volts.get('base')!) / 1e6, ic = (5 - s.volts.get('col')!) / 1000;
  near(ic / ib, 100, 0.5);
});

test('a capacitor charges with the RC time constant', () => {
  const rc: Board = [
    { id: 'S', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'square', volts: 2.5, offset: 2.5, hz: 1 } },
    { id: 'R', type: 'resistor', a: 'in', b: 'out', ohms: 10_000 },
    { id: 'C', type: 'capacitor', a: 'out', b: 'gnd', farads: 1e-6 },
  ];
  // Falls from 5 V when the square wave drops at 0.5 s; one time constant later 36.8 % remains.
  const run = simulate(rc, 0.51, 1e-5);
  near(run.at(-1)!.volts.get('out')!, 5 * Math.exp(-1), 0.01);
});

const filter: Board = [
  { id: 'S', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 1, offset: 0, hz: 1000 } },
  { id: 'R', type: 'resistor', a: 'in', b: 'out', ohms: 1000 },
  { id: 'C', type: 'capacitor', a: 'out', b: 'gnd', farads: 1 / (2 * Math.PI * 1000 * 1000) },
];

test('at its corner frequency a low-pass filter passes 0.707', () => {
  near(acVolts(filter, 'out'), 0.5, 0.01);
  near(acVolts(filter, 'in'), Math.SQRT1_2, 0.002);
  near(acVolts(breakPart(filter, { part: 'C', kind: 'open' }), 'out'), Math.SQRT1_2, 0.002, 'no capacitor, no filtering');
});

test('a leaky capacitor shows on the ohms range', () => {
  const cap: Board = [{ id: 'C', type: 'capacitor', a: 'p', b: 'gnd', farads: 1e-6 }];
  assert.equal(ohms(cap, 'p', 'gnd'), OPEN);
  near(ohms(breakPart(cap, { part: 'C', kind: 'leaky', ohms: 4700 }), 'p', 'gnd'), 4700, 0.1);
});

test('the scope returns the asked number of samples', () => {
  const [input, output] = scope(filter, ['in', 'out'], 0.002, 400, 0.02);
  assert.equal(input.volts.length, 400);
  near(Math.max(...input.volts), 1, 0.01);
  near(Math.max(...output.volts), Math.SQRT1_2, 0.02);
});

test('mistakes are reported, not guessed around', () => {
  assert.throws(() => dcVolts(divider, 'nowhere'), /No point/);
  assert.throws(() => breakPart(divider, { part: 'R9', kind: 'open' }), /No part/);
  assert.throws(() => breakPart(divider, { part: 'V1', kind: 'open' }), /Sources/);
});

test('after an open fault every point can still be probed', () => {
  const chain: Board = [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'end', ohms: 1000 },
  ];
  near(dcVolts(breakPart(chain, { part: 'R1', kind: 'open' }), 'end'), 0, 1e-3);
  near(dcVolts(breakPart(transistorSwitch, { part: 'Q1', kind: 'open' }), 'col'), 5, 2e-3);
  near(dcVolts(breakPart(transistorSwitch, { part: 'Q1', kind: 'open' }), 'base'), 5 * 10e6 / 10_010_000, 0.01);
});

test('a short across the supply pulls the rail down', () => {
  const rail: Board = [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'C1', type: 'capacitor', a: 'vcc', b: 'gnd', farads: 1e-5 },
  ];
  near(dcVolts(rail, 'vcc'), 5, 1e-3);
  near(dcVolts(breakPart(rail, { part: 'C1', kind: 'short' }), 'vcc'), 5 * 0.05 / 0.55, 0.01);
});

test('every fault on every test board can be measured without an error', () => {
  for (const board of [divider, lamp, transistorSwitch, filter]) {
    for (const fault of faultsFor(board)) {
      const got = readings(breakPart(board, fault), board);
      assert.ok(got.every((v) => !Number.isNaN(v)), JSON.stringify(fault));
    }
  }
});

test('faults that change no reading are listed, so puzzles can skip them', () => {
  const names = (board: Board) => hiddenFaults(board).map((f) => `${f.part} ${f.kind}${'factor' in f ? ' ' + f.factor : ''}`);
  assert.deepEqual(names(divider), []);
  // With only DC, a capacitor that is missing or the wrong size looks healthy.
  const rail: Board = [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'C1', type: 'capacitor', a: 'vcc', b: 'gnd', farads: 1e-5 },
  ];
  assert.deepEqual(names(rail), ['C1 open', 'C1 wrong-value 10', 'C1 wrong-value 0.1']);
  assert.deepEqual(names(lamp), []);
  assert.deepEqual(names(filter), []);
  // More gain changes nothing in a switch that is already fully on.
  assert.deepEqual(names(transistorSwitch), ['Q1 wrong-value 10']);
});
