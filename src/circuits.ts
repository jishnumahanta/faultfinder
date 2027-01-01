/** Every circuit: its parts, and where they sit on the drawing. */
import type { Board } from '../engine/circuit.ts';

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
  /** What a healthy board does. "{ok dcv a}" stands for a reading, and is filled in from the table. */
  about: string;
  board: Board;
  layout: Layout;
}

export const divider: Circuit = {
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

export const lamps: Circuit = {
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

export const lampSwitch: Circuit = {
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

export const toneFilter: Circuit = {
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

export const lampDriver: Circuit = {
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

export const rectifier: Circuit = {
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

export const bridge: Circuit = {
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

export const backupSupply: Circuit = {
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

export const lampString: Circuit = {
  id: 'lamp-string',
  name: 'Lamp string',
  about: 'Two LED lamps and a resistor share one path from a 9 V supply, so the same current passes through all three. On a healthy board both lamps light up. A reads about {ok dcv a} and B reads about {ok dcv b}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 9 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 470 },
    { id: 'D1', type: 'led', anode: 'a', cathode: 'b' },
    { id: 'D2', type: 'led', anode: 'b', cathode: 'gnd' },
  ],
  layout: {
    parts: { V1: [[60, 40], [60, 280]], R1: [[230, 40], [230, 120]], D1: [[230, 120], [230, 200]], D2: [[230, 200], [230, 280]] },
    wires: [[[60, 40], [230, 40]], [[60, 280], [230, 280]]],
    points: {
      vcc: { at: [145, 40], label: 'V+', side: 'above' },
      a: { at: [230, 120], label: 'A', side: 'left' },
      b: { at: [230, 200], label: 'B', side: 'left' },
      gnd: { at: [145, 280], label: 'GND', side: 'below' },
    },
  },
};

export const sensorSupply: Circuit = {
  id: 'sensor-supply',
  name: 'Sensor supply',
  about: 'R1 and R2 divide a 12 V supply, and R3 carries the result to a sensor that behaves like the resistor R4. On a healthy board A reads about {ok dcv a} and B reads about {ok dcv b}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 12 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'a', ohms: 1000 },
    { id: 'R2', type: 'resistor', a: 'a', b: 'gnd', ohms: 2200 },
    { id: 'R3', type: 'resistor', a: 'a', b: 'b', ohms: 470 },
    { id: 'R4', type: 'resistor', a: 'b', b: 'gnd', ohms: 4700 },
  ],
  layout: {
    parts: {
      V1: [[50, 40], [50, 280]],
      R1: [[150, 40], [150, 160]], R2: [[150, 160], [150, 280]],
      R3: [[150, 160], [280, 160]], R4: [[280, 160], [280, 280]],
    },
    wires: [[[50, 40], [150, 40]], [[50, 280], [280, 280]]],
    points: {
      vcc: { at: [100, 40], label: 'V+', side: 'above' },
      a: { at: [150, 160], label: 'A', side: 'left' },
      b: { at: [280, 160], label: 'B', side: 'above' },
      gnd: { at: [100, 280], label: 'GND', side: 'below' },
    },
  },
};

export const protectedLight: Circuit = {
  id: 'protected-light',
  name: 'Protected power light',
  about: 'D1 protects the board if the 9 V supply is connected the wrong way round. After it, R1 and the lamp D2 show that power is on, and R2 is the load. On a healthy board the lamp lights up. A reads about {ok dcv a} and B reads about {ok dcv b}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 9 },
    { id: 'D1', type: 'diode', anode: 'vcc', cathode: 'a' },
    { id: 'R1', type: 'resistor', a: 'a', b: 'b', ohms: 680 },
    { id: 'D2', type: 'led', anode: 'b', cathode: 'gnd' },
    { id: 'R2', type: 'resistor', a: 'a', b: 'gnd', ohms: 2200 },
  ],
  layout: {
    parts: {
      V1: [[50, 60], [50, 280]], D1: [[110, 60], [190, 60]],
      R1: [[190, 60], [190, 170]], D2: [[190, 170], [190, 280]], R2: [[290, 60], [290, 280]],
    },
    wires: [[[50, 60], [110, 60]], [[190, 60], [290, 60]], [[50, 280], [290, 280]]],
    points: {
      vcc: { at: [90, 60], label: 'V+', side: 'above' },
      a: { at: [240, 60], label: 'A', side: 'above' },
      b: { at: [190, 170], label: 'B', side: 'left' },
      gnd: { at: [120, 280], label: 'GND', side: 'below' },
    },
  },
};

export const follower: Circuit = {
  id: 'voltage-follower',
  name: 'Voltage follower',
  about: 'R1 and R2 set a voltage at the base, and the transistor repeats it at OUT, one diode drop lower, with more current to give. On a healthy board BASE reads about {ok dcv base} and OUT reads about {ok dcv out}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 9 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'base', ohms: 4700 },
    { id: 'R2', type: 'resistor', a: 'base', b: 'gnd', ohms: 10_000 },
    { id: 'Q1', type: 'npn', c: 'vcc', b: 'base', e: 'out', gain: 100 },
    { id: 'R3', type: 'resistor', a: 'out', b: 'gnd', ohms: 1000 },
  ],
  layout: {
    parts: {
      V1: [[40, 40], [40, 280]], R1: [[140, 40], [140, 150]], R2: [[140, 150], [140, 280]],
      Q1: [[260, 40], [140, 150], [260, 200]], R3: [[260, 200], [260, 280]],
    },
    wires: [[[40, 40], [260, 40]], [[40, 280], [260, 280]]],
    points: {
      vcc: { at: [90, 40], label: 'V+', side: 'above' },
      base: { at: [140, 150], label: 'BASE', side: 'left' },
      out: { at: [260, 200], label: 'OUT', side: 'right' },
      gnd: { at: [90, 280], label: 'GND', side: 'below' },
    },
  },
};

export const amplifier: Circuit = {
  id: 'amplifier-stage',
  name: 'Amplifier stage',
  about: 'Before it can amplify, a transistor must rest at the right voltages. R1 and R2 set the base, and R3 and R4 set the collector and the emitter. On a healthy board BASE reads about {ok dcv base}, E reads about {ok dcv emit} and C reads about {ok dcv col}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 12 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'base', ohms: 47_000 },
    { id: 'R2', type: 'resistor', a: 'base', b: 'gnd', ohms: 10_000 },
    { id: 'R3', type: 'resistor', a: 'vcc', b: 'col', ohms: 4700 },
    { id: 'Q1', type: 'npn', c: 'col', b: 'base', e: 'emit', gain: 100 },
    { id: 'R4', type: 'resistor', a: 'emit', b: 'gnd', ohms: 1000 },
  ],
  layout: {
    parts: {
      V1: [[30, 40], [30, 280]], R1: [[155, 40], [155, 160]], R2: [[155, 160], [155, 280]],
      R3: [[260, 40], [260, 110]], Q1: [[260, 110], [155, 160], [260, 210]], R4: [[260, 210], [260, 280]],
    },
    wires: [[[30, 40], [260, 40]], [[30, 280], [260, 280]]],
    points: {
      vcc: { at: [92, 40], label: 'V+', side: 'above' },
      base: { at: [155, 160], label: 'BASE', side: 'left' },
      col: { at: [260, 110], label: 'C', side: 'right' },
      emit: { at: [260, 210], label: 'E', side: 'right' },
      gnd: { at: [92, 280], label: 'GND', side: 'below' },
    },
  },
};

export const twoStage: Circuit = {
  id: 'two-stage-switch',
  name: 'Two-stage switch',
  about: 'Q1 is switched on by R1 and pulls MID low. That leaves Q2 without base current, so Q2 is off and OUT is high. On a healthy board BASE reads about {ok dcv base}, MID reads about {ok dcv mid} and OUT reads about {ok dcv out}.',
  board: [
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'base', ohms: 10_000 },
    { id: 'R2', type: 'resistor', a: 'vcc', b: 'mid', ohms: 1000 },
    { id: 'Q1', type: 'npn', c: 'mid', b: 'base', e: 'gnd', gain: 100 },
    { id: 'R3', type: 'resistor', a: 'vcc', b: 'out', ohms: 1000 },
    { id: 'Q2', type: 'npn', c: 'out', b: 'mid', e: 'gnd', gain: 100 },
  ],
  layout: {
    parts: {
      V1: [[30, 40], [30, 280]], R1: [[95, 40], [95, 180]],
      R2: [[175, 40], [175, 110]], Q1: [[175, 110], [95, 180], [175, 230]],
      R3: [[300, 40], [300, 110]], Q2: [[300, 110], [225, 180], [300, 230]],
    },
    wires: [[[30, 40], [300, 40]], [[30, 280], [300, 280]], [[175, 110], [225, 110], [225, 180]], [[175, 230], [175, 280]], [[300, 230], [300, 280]]],
    points: {
      vcc: { at: [62, 40], label: 'V+', side: 'above' },
      base: { at: [95, 180], label: 'BASE', side: 'below' },
      mid: { at: [225, 130], label: 'MID', side: 'right' },
      out: { at: [300, 110], label: 'OUT', side: 'left' },
      gnd: { at: [95, 280], label: 'GND', side: 'below' },
    },
  },
};

export const coupling: Circuit = {
  id: 'coupling-stage',
  name: 'Coupling stage',
  about: 'C1 passes a 1 kHz tone and blocks any steady voltage. R1 and R2 then hold OUT at half of the 5 V supply, so the tone swings around that level. On a healthy board OUT reads about {ok dcv out} DC and {ok acv out} AC.',
  board: [
    { id: 'S1', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 1, offset: 0, hz: 1000 } },
    { id: 'C1', type: 'capacitor', a: 'in', b: 'out', farads: 1e-6 },
    { id: 'R1', type: 'resistor', a: 'vcc', b: 'out', ohms: 10_000 },
    { id: 'R2', type: 'resistor', a: 'out', b: 'gnd', ohms: 10_000 },
    { id: 'V1', type: 'supply', plus: 'vcc', minus: 'gnd', volts: 5 },
  ],
  layout: {
    parts: {
      S1: [[50, 160], [50, 280]], C1: [[80, 160], [200, 160]],
      R1: [[200, 40], [200, 160]], R2: [[200, 160], [200, 280]], V1: [[305, 40], [305, 280]],
    },
    wires: [[[50, 160], [80, 160]], [[200, 40], [305, 40]], [[50, 280], [305, 280]]],
    points: {
      in: { at: [80, 160], label: 'IN', side: 'above' },
      out: { at: [200, 160], label: 'OUT', side: 'right' },
      vcc: { at: [252, 40], label: 'V+', side: 'above' },
      gnd: { at: [120, 280], label: 'GND', side: 'below' },
    },
  },
};

export const smoothed: Circuit = {
  id: 'smoothed-supply',
  name: 'Smoothed supply',
  about: 'D1 and C1 turn a 100 Hz AC signal into DC, then R1 and C2 smooth it a second time for the load R2. On a healthy board A reads about {ok dcv a} DC with {ok acv a} AC of ripple. OUT reads about {ok dcv out} DC with only {ok acv out} AC.',
  board: [
    { id: 'S1', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 9, offset: 0, hz: 100 } },
    { id: 'D1', type: 'diode', anode: 'in', cathode: 'a' },
    { id: 'C1', type: 'capacitor', a: 'a', b: 'gnd', farads: 10e-6 },
    { id: 'R1', type: 'resistor', a: 'a', b: 'out', ohms: 1000 },
    { id: 'C2', type: 'capacitor', a: 'out', b: 'gnd', farads: 10e-6 },
    { id: 'R2', type: 'resistor', a: 'out', b: 'gnd', ohms: 10_000 },
  ],
  layout: {
    parts: {
      S1: [[40, 60], [40, 260]], D1: [[70, 60], [140, 60]], C1: [[140, 60], [140, 260]],
      R1: [[140, 60], [232, 60]], C2: [[232, 60], [232, 260]], R2: [[299, 60], [299, 260]],
    },
    wires: [[[40, 60], [70, 60]], [[232, 60], [299, 60]], [[40, 260], [299, 260]]],
    points: {
      in: { at: [70, 60], label: 'IN', side: 'above' },
      a: { at: [140, 60], label: 'A', side: 'above' },
      out: { at: [232, 60], label: 'OUT', side: 'above' },
      gnd: { at: [95, 260], label: 'GND', side: 'below' },
    },
  },
};

export const limiter: Circuit = {
  id: 'signal-limiter',
  name: 'Signal limiter',
  about: 'Two diodes facing opposite ways stop the signal from going far above or below 0 V. On a healthy board IN reads about {ok acv in} AC, OUT reads about {ok acv out} AC, and both read 0 V DC.',
  board: [
    { id: 'S1', type: 'signal', plus: 'in', minus: 'gnd', wave: { shape: 'sine', volts: 5, offset: 0, hz: 1000 } },
    { id: 'R1', type: 'resistor', a: 'in', b: 'out', ohms: 1000 },
    { id: 'D1', type: 'diode', anode: 'out', cathode: 'gnd' },
    { id: 'D2', type: 'diode', anode: 'gnd', cathode: 'out' },
  ],
  layout: {
    parts: { S1: [[50, 60], [50, 260]], R1: [[90, 60], [190, 60]], D1: [[190, 60], [190, 260]], D2: [[280, 260], [280, 60]] },
    wires: [[[50, 60], [90, 60]], [[190, 60], [280, 60]], [[50, 260], [280, 260]]],
    points: {
      in: { at: [90, 60], label: 'IN', side: 'above' },
      out: { at: [235, 60], label: 'OUT', side: 'above' },
      gnd: { at: [120, 260], label: 'GND', side: 'below' },
    },
  },
};

/** In the order a teacher sees them, from simple to involved. */
export const CIRCUITS: Circuit[] = [
  lamps, divider, lampString, sensorSupply, backupSupply, protectedLight, bridge,
  lampSwitch, lampDriver, follower, twoStage, amplifier,
  toneFilter, coupling, rectifier, limiter, smoothed,
];
