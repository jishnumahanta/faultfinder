import type { Board } from '../engine/circuit.ts';
import type { Fault } from '../engine/faults.ts';

export type XY = [number, number];

/** Where things sit on the drawing. A two-lead part is drawn from its first point to its second. */
export interface Layout {
  parts: Record<string, XY[]>;
  wires: XY[][];
  points: Record<string, { at: XY; label: string; side?: 'left' | 'right' | 'above' | 'below' }>;
}

export interface Circuit { board: Board; layout: Layout }

export interface Puzzle { id: string; title: string; complaint: string; circuit: Circuit; fault: Fault }

const divider: Circuit = {
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 9 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 1000 },
    { id: 'R2', type: 'resistor', a: 'a', b: 'b', ohms: 2200 },
    { id: 'R3', type: 'resistor', a: 'b', b: 'gnd', ohms: 1000 },
  ],
  layout: {
    parts: { V1: [[60, 40], [60, 280]], R1: [[250, 40], [250, 120]], R2: [[250, 120], [250, 200]], R3: [[250, 200], [250, 280]] },
    wires: [[[60, 40], [250, 40]], [[60, 280], [250, 280]]],
    points: {
      vcc: { at: [160, 40], label: 'V+', side: 'above' },
      a: { at: [250, 120], label: 'A', side: 'left' },
      b: { at: [250, 200], label: 'B', side: 'left' },
      gnd: { at: [160, 280], label: 'GND', side: 'below' },
    },
  },
};

const lamps: Circuit = {
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 330 },
    { id: 'D1', type: 'led', anode: 'a', cathode: 'gnd' },
    { id: 'R2', type: 'resistor', a: 'vcc', b: 'b', ohms: 330 },
    { id: 'D2', type: 'led', anode: 'b', cathode: 'gnd' },
  ],
  layout: {
    parts: {
      V1: [[50, 40], [50, 280]],
      R1: [[170, 40], [170, 160]], D1: [[170, 160], [170, 280]],
      R2: [[290, 40], [290, 160]], D2: [[290, 160], [290, 280]],
    },
    wires: [[[50, 40], [290, 40]], [[50, 280], [290, 280]]],
    points: {
      vcc: { at: [110, 40], label: 'V+', side: 'above' },
      a: { at: [170, 160], label: 'A', side: 'left' },
      b: { at: [290, 160], label: 'B', side: 'left' },
      gnd: { at: [110, 280], label: 'GND', side: 'below' },
    },
  },
};

const lampSwitch: Circuit = {
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'base', ohms: 10_000 },
    { id: 'R2', type: 'resistor', a: 'vcc', b: 'out', ohms: 1000 },
    { id: 'Q1', type: 'npn', c: 'out', b: 'base', e: 'gnd', gain: 100 },
  ],
  layout: {
    // A transistor lists collector, base, emitter positions.
    parts: { V1: [[50, 40], [50, 280]], R1: [[140, 40], [140, 180]], R2: [[270, 40], [270, 130]], Q1: [[270, 130], [140, 180], [270, 230]] },
    wires: [[[50, 40], [270, 40]], [[50, 280], [270, 280]], [[270, 230], [270, 280]]],
    points: {
      vcc: { at: [95, 40], label: 'V+', side: 'above' },
      base: { at: [140, 180], label: 'BASE', side: 'below' },
      out: { at: [270, 130], label: 'OUT', side: 'right' },
      gnd: { at: [140, 280], label: 'GND', side: 'below' },
    },
  },
};

const toneFilter: Circuit = {
  board: [
    { id: 'S1', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 1, offset: 0, hz: 1000 } },
    { id: 'R1', type: 'resistor', a: 'in', b: 'out', ohms: 1000 },
    { id: 'C1', type: 'capacitor', a: 'out', b: 'gnd', farads: 159e-9 },
  ],
  layout: {
    parts: { S1: [[60, 60], [60, 260]], R1: [[100, 60], [260, 60]], C1: [[260, 60], [260, 260]] },
    wires: [[[60, 60], [100, 60]], [[60, 260], [260, 260]]],
    points: {
      in: { at: [100, 60], label: 'IN', side: 'above' },
      out: { at: [260, 60], label: 'OUT', side: 'above' },
      gnd: { at: [160, 260], label: 'GND', side: 'below' },
    },
  },
};

export const PUZZLES: Puzzle[] = [
  { id: 'dark-led', title: 'One light is out', complaint: 'This board has two indicator lamps. D2 lights up. D1 stays dark.', circuit: lamps, fault: { part: 'D1', kind: 'open' } },
  { id: 'dead-tap', title: 'Nothing at tap B', complaint: 'Tap B should sit a little above 2 V. The sensor that reads it sees almost nothing.', circuit: divider, fault: { part: 'R2', kind: 'open' } },
  { id: 'stuck-high', title: 'The output stays high', complaint: 'OUT should be pulled close to 0 V. It sits at the supply voltage.', circuit: lampSwitch, fault: { part: 'R1', kind: 'open' } },
  { id: 'stuck-again', title: 'Same complaint, second unit', complaint: 'Another of the same board: OUT stays at the supply voltage. Do not assume it is the same part.', circuit: lampSwitch, fault: { part: 'Q1', kind: 'open' } },
  { id: 'low-tap', title: 'Both taps read low', complaint: 'The board works, but A and B both read well below what they should.', circuit: divider, fault: { part: 'R1', kind: 'wrong-value', factor: 10 } },
  { id: 'silent-out', title: 'No tone at the output', complaint: 'A 1 kHz tone goes in at IN. Some of it should come out at OUT. Nothing does.', circuit: toneFilter, fault: { part: 'C1', kind: 'short' } },
];
