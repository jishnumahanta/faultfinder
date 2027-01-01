import type { Board } from '../engine/circuit.ts';
import type { Fault } from '../engine/faults.ts';

export type XY = [number, number];

/** Where things sit on the drawing. A two-lead part is drawn from its first point to its second. */
export interface Layout {
  parts: Record<string, XY[]>;
  wires: XY[][];
  points: Record<string, { at: XY; label: string; side?: 'left' | 'right' | 'above' | 'below' }>;
}

export interface Circuit {
  id: string;
  name: string;
  /** What a healthy board does, with the voltages a technician would expect. */
  about: string;
  board: Board;
  layout: Layout;
}

export interface Puzzle {
  id: string;
  title: string;
  level: 1 | 2 | 3;
  complaint: string;
  /** Shown after solving: which readings give the fault away. */
  debrief: string;
  circuit: Circuit;
  fault: Fault;
}

const divider: Circuit = {
  id: 'voltage-divider',
  name: 'Voltage divider',
  about: 'Three resistors in a row share the 9 V supply. On a healthy board A reads about 6.9 V and B reads about 2.1 V.',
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
  id: 'two-lamps',
  name: 'Two lamps',
  about: 'Two lamps, each with its own resistor, run from a 5 V supply. On a healthy board both lamps light up, and A and B both read about 1.9 V.',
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
  id: 'transistor-switch',
  name: 'Transistor switch',
  about: 'R1 feeds the base of the transistor, which switches it on and pulls OUT low. On a healthy board BASE reads about 0.7 V and OUT reads about 54 mV.',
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
  id: 'low-pass-filter',
  name: 'Low-pass filter',
  about: 'The filter passes low tones and weakens high tones. At 1 kHz a healthy board reads about 0.71 V AC at IN and 0.5 V AC at OUT.',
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

const lampDriver: Circuit = {
  id: 'lamp-driver',
  name: 'Lamp driver',
  about: 'A transistor switches on an LED lamp that has a series resistor. On a healthy board BASE reads about 0.7 V, A reads about 2 V and C reads about 71 mV.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'base', ohms: 10_000 },
    { id: 'R2', type: 'resistor', a: 'vcc', b: 'a', ohms: 330 },
    { id: 'D1', type: 'led', anode: 'a', cathode: 'col' },
    { id: 'Q1', type: 'npn', c: 'col', b: 'base', e: 'gnd', gain: 100 },
  ],
  layout: {
    parts: {
      V1: [[50, 40], [50, 280]],
      R1: [[140, 40], [140, 205]],
      R2: [[270, 40], [270, 100]], D1: [[270, 100], [270, 168]],
      Q1: [[270, 168], [140, 205], [270, 245]],
    },
    wires: [[[50, 40], [270, 40]], [[50, 280], [270, 280]], [[270, 245], [270, 280]]],
    points: {
      vcc: { at: [95, 40], label: 'V+', side: 'above' },
      base: { at: [140, 205], label: 'BASE', side: 'below' },
      a: { at: [270, 100], label: 'A', side: 'left' },
      col: { at: [270, 168], label: 'C', side: 'left' },
      gnd: { at: [140, 280], label: 'GND', side: 'below' },
    },
  },
};

const rectifier: Circuit = {
  id: 'rectifier',
  name: 'Rectifier',
  about: 'The diode and capacitor turn a 100 Hz AC signal into a DC voltage for the load R1. On a healthy board IN reads about 6.4 V AC, and OUT reads about 8 V DC with only 0.22 V AC of ripple.',
  board: [
    { id: 'S1', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 9, offset: 0, hz: 100 } },
    { id: 'D1', type: 'diode', anode: 'in', cathode: 'out' },
    { id: 'C1', type: 'capacitor', a: 'out', b: 'gnd', farads: 10e-6 },
    { id: 'R1', type: 'resistor', a: 'out', b: 'gnd', ohms: 10_000 },
  ],
  layout: {
    parts: { S1: [[60, 60], [60, 260]], D1: [[100, 60], [200, 60]], C1: [[200, 60], [200, 260]], R1: [[290, 60], [290, 260]] },
    wires: [[[60, 60], [100, 60]], [[200, 60], [290, 60]], [[60, 260], [290, 260]]],
    points: {
      in: { at: [100, 60], label: 'IN', side: 'above' },
      out: { at: [200, 60], label: 'OUT', side: 'above' },
      gnd: { at: [130, 260], label: 'GND', side: 'below' },
    },
  },
};

const bridge: Circuit = {
  id: 'bridge',
  name: 'Resistor bridge',
  about: 'Two voltage dividers stand side by side, and both divide the 9 V supply in the same ratio. On a healthy board A and B both read about 6.2 V, so there is almost 0 V between them.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 9 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 1000 },
    { id: 'R2', type: 'resistor', a: 'a', b: 'gnd', ohms: 2200 },
    { id: 'R3', type: 'resistor', a: 'vcc', b: 'b', ohms: 10_000 },
    { id: 'R4', type: 'resistor', a: 'b', b: 'gnd', ohms: 22_000 },
  ],
  layout: {
    parts: {
      V1: [[50, 40], [50, 280]],
      R1: [[150, 40], [150, 160]], R2: [[150, 160], [150, 280]],
      R3: [[270, 40], [270, 160]], R4: [[270, 160], [270, 280]],
    },
    wires: [[[50, 40], [270, 40]], [[50, 280], [270, 280]]],
    points: {
      vcc: { at: [100, 40], label: 'V+', side: 'above' },
      a: { at: [150, 160], label: 'A', side: 'left' },
      b: { at: [270, 160], label: 'B', side: 'left' },
      gnd: { at: [100, 280], label: 'GND', side: 'below' },
    },
  },
};

const backupSupply: Circuit = {
  id: 'backup-supply',
  name: 'Backup supply',
  about: 'Two diodes let a 9 V main supply or a 6 V backup battery feed the same load, and the higher one wins. On a healthy board MAIN reads about 9 V, BACKUP reads 6 V and OUT reads about 8.3 V.',
  board: [
    { id: 'V1', type: 'supply', plus: 'main', minus: 'gnd', volts: 9 },
    { id: 'V2', type: 'supply', plus: 'bat', minus: 'gnd', volts: 6 },
    { id: 'D1', type: 'diode', anode: 'main', cathode: 'out' },
    { id: 'D2', type: 'diode', anode: 'bat', cathode: 'out' },
    { id: 'R1', type: 'resistor', a: 'out', b: 'gnd', ohms: 1000 },
  ],
  layout: {
    parts: {
      V1: [[50, 60], [50, 280]], V2: [[130, 160], [130, 280]],
      D1: [[100, 60], [220, 60]], D2: [[130, 160], [220, 160]],
      R1: [[290, 60], [290, 280]],
    },
    wires: [[[50, 60], [100, 60]], [[220, 60], [290, 60]], [[220, 160], [220, 60]], [[50, 280], [290, 280]]],
    points: {
      main: { at: [100, 60], label: 'MAIN', side: 'above' },
      bat: { at: [130, 160], label: 'BACKUP', side: 'above' },
      out: { at: [250, 60], label: 'OUT', side: 'above' },
      gnd: { at: [210, 280], label: 'GND', side: 'below' },
    },
  },
};

export const CIRCUITS: Circuit[] = [divider, lamps, lampSwitch, toneFilter, lampDriver, rectifier, bridge, backupSupply];

export const PUZZLES: Puzzle[] = [
  {
    id: 'dark-led', title: 'One light is out', level: 1, circuit: lamps, fault: { part: 'D1', kind: 'open' },
    complaint: 'This board has two indicator lamps. The right lamp lights up. The left lamp stays dark.',
    debrief: 'A reads 5 V, but B reads 1.9 V. A full 5 V at A means that no current flows through R1, so nothing is dropped across it. The path is broken after A, so D1 is open.',
  },
  {
    id: 'dead-tap', title: 'Nothing at tap B', level: 1, circuit: divider, fault: { part: 'R2', kind: 'open' },
    complaint: 'Tap B should sit a little above 2 V. The sensor that reads it sees almost nothing.',
    debrief: 'A reads 9 V and B reads 0 V, so the whole supply voltage is across R2. With the power off, R2 reads OL instead of 2.2 kΩ. R2 is open.',
  },
  {
    id: 'backup-or', title: 'The load voltage is low', level: 1, circuit: backupSupply, fault: { part: 'D1', kind: 'open' },
    complaint: 'The main supply is connected, but the load gets much less than the usual 8.3 V.',
    debrief: 'MAIN reads 9 V, so the main supply is good. OUT reads only 5.3 V, which is the 6 V backup minus one diode drop. The main supply does not get through D1, so D1 is open.',
  },
  {
    id: 'stuck-high', title: 'The output stays high', level: 1, circuit: lampSwitch, fault: { part: 'R1', kind: 'open' },
    complaint: 'OUT should be pulled close to 0 V. It sits at the supply voltage.',
    debrief: 'BASE reads 0 V instead of 0.7 V, so no current reaches the transistor. V+ reads 5 V, and with the power off R1 reads OL instead of 10 kΩ. R1 is open.',
  },
  {
    id: 'stuck-again', title: 'Same complaint, second unit', level: 2, circuit: lampSwitch, fault: { part: 'Q1', kind: 'open' },
    complaint: 'Another of the same board: OUT stays at the supply voltage. Do not assume it is the same part.',
    debrief: 'BASE reads 5 V, so R1 is delivering voltage but no base current flows. A good base holds this point at about 0.7 V. The transistor Q1 is open.',
  },
  {
    id: 'low-tap', title: 'Both taps read low', level: 2, circuit: divider, fault: { part: 'R1', kind: 'wrong-value', factor: 10 },
    complaint: 'The board works, but A and B both read well below what they should.',
    debrief: 'A reads 2.2 V instead of 6.9 V, and B reads 0.68 V instead of 2.1 V. More voltage than normal is dropped between V+ and A. With the power off, R1 reads 10 kΩ instead of 1 kΩ.',
  },
  {
    id: 'lamp-short', title: 'The lamp never lights', level: 2, circuit: lampDriver, fault: { part: 'D1', kind: 'short' },
    complaint: 'The lamp on this board stays dark, even though the supply is on.',
    debrief: 'A reads 88 mV instead of 2 V, and C reads almost the same voltage. A lit LED has about 2 V across it, but here there is almost none. The continuity test beeps across D1, so D1 is shorted.',
  },
  {
    id: 'silent-out', title: 'No tone at the output', level: 2, circuit: toneFilter, fault: { part: 'C1', kind: 'short' },
    complaint: 'A 1 kHz tone goes in at IN. Some of it should come out at OUT. Nothing does.',
    debrief: 'IN reads 0.71 V AC, but OUT reads 0 V AC. With the power off, the continuity test beeps from OUT to GND. C1 is shorted and takes the signal to ground.',
  },
  {
    id: 'no-dc', title: 'No DC from the power board', level: 2, circuit: rectifier, fault: { part: 'D1', kind: 'short' },
    complaint: 'This board should give about 8 V DC at OUT. The DC range shows almost 0 V.',
    debrief: 'OUT reads 0 V DC but 6.4 V AC, which is the same AC voltage as IN. The signal passes to OUT in both directions, so nothing is rectified. The continuity test beeps across D1, so D1 is shorted.',
  },
  {
    id: 'dim-lamp', title: 'The lamp is dim', level: 3, circuit: lampDriver, fault: { part: 'R1', kind: 'wrong-value', factor: 10 },
    complaint: 'The lamp lights, but it is weaker than on a good board.',
    debrief: 'C reads 1.7 V instead of 71 mV, so the transistor is not fully on. BASE still reads about 0.7 V, and a weak transistor would give the same voltages. With the power off, R1 reads 100 kΩ instead of 10 kΩ, so too little base current is the cause.',
  },
  {
    id: 'unbalanced', title: 'The bridge is out of balance', level: 3, circuit: bridge, fault: { part: 'R4', kind: 'wrong-value', factor: 0.1 },
    complaint: 'A and B should read the same voltage. There are several volts between them.',
    debrief: 'A reads 6.2 V, which is normal, but B reads 1.6 V. A wrong R3 could give the same voltage, so measure with the power off. From B to GND the meter reads 1.9 kΩ instead of 8.3 kΩ, so R4 has a value that is too low.',
  },
  {
    id: 'more-ripple', title: 'The supply is noisy', level: 3, circuit: rectifier, fault: { part: 'C1', kind: 'leaky', ohms: 4700 },
    complaint: 'Equipment powered from OUT picks up a hum. The DC voltage looks only a little low.',
    debrief: 'OUT reads 0.6 V AC of ripple instead of 0.22 V, and 7.4 V DC instead of 8 V. With the power off, OUT to GND reads 3.2 kΩ instead of the 10 kΩ of the load. A good capacitor does not pass DC, so C1 is leaking.',
  },
];
