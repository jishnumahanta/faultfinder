/** A board is a list of parts joined at named points. The point "gnd" is 0 V. */
export type Wave = { shape: 'sine' | 'square'; volts: number; offset: number; hz: number };

export type Part =
  | { id: string; type: 'resistor'; a: string; b: string; ohms: number }
  | { id: string; type: 'capacitor'; a: string; b: string; farads: number; leakOhms?: number }
  | { id: string; type: 'diode' | 'led'; anode: string; cathode: string }
  | { id: string; type: 'npn'; c: string; b: string; e: string; gain: number }
  | { id: string; type: 'supply'; plus: string; minus: string; volts: number; /** Internal resistance, 0.5 Ω unless given. */ ohms?: number }
  | { id: string; type: 'signal'; plus: string; minus: string; wave: Wave };

export type Board = Part[];

export function pointsOf(p: Part): string[] {
  switch (p.type) {
    case 'resistor': case 'capacitor': return [p.a, p.b];
    case 'diode': case 'led': return [p.anode, p.cathode];
    case 'npn': return [p.c, p.b, p.e];
    default: return [p.plus, p.minus];
  }
}
