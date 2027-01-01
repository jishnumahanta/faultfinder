/** Draws a board as SVG, with a test point at every node. */
import type { Part } from '../engine/circuit.ts';
import type { Circuit, XY } from './circuits.ts';

const si = (v: number, unit: string) =>
  v >= 1e6 ? `${v / 1e6} M${unit}` : v >= 1e3 ? `${v / 1e3} k${unit}` : v >= 1 ? `${v} ${unit}` : v >= 1e-6 ? `${+(v * 1e6).toFixed(3)} μ${unit}` : `${Math.round(v * 1e9)} n${unit}`;

function valueOf(p: Part): string {
  switch (p.type) {
    case 'resistor': return si(p.ohms, 'Ω');
    case 'capacitor': return si(p.farads, 'F');
    case 'supply': return `${p.volts} V`;
    case 'signal': return `${p.wave.volts} V peak`;
    case 'led': return 'LED';
    default: return '';
  }
}

const path = (d: string, cls = 'ink') => `<path class="${cls}" d="${d}"/>`;

/** The symbol of a two-lead part, drawn along the x axis and centred on 0. */
function symbol(p: Part): { half: number; art: string } {
  switch (p.type) {
    case 'resistor': return { half: 22, art: path('M-22 0l4 -8l7 16l7 -16l7 16l7 -16l7 16l5 -8') };
    case 'capacitor': return { half: 5, art: path('M-5 -14V14M5 -14V14') };
    case 'supply': return { half: 6, art: path('M-6 -16V16M6 -8V8') };
    case 'signal': return { half: 17, art: `<circle class="ink" r="17"/>${path('M-10 0q5 -11 10 0t10 0')}` };
    default: return {
      half: 11,
      art: path('M-11 -11L11 0L-11 11Z') + path('M11 -11V11') + (p.type === 'led' ? path('M-2 -13l8 -9m-5 0h5v5M8 -10l8 -9m-5 0h5v5') : ''),
    };
  }
}

function drawPart(p: Part, at: XY[]): string {
  if (p.type === 'npn') {
    const [c, b, e] = at;
    const x = c[0] - 20, y = b[1];
    return `<circle class="ink" cx="${x + 8}" cy="${y}" r="27"/>` +
      path(`M${b[0]} ${y}H${x}M${x} ${y - 17}V${y + 17}M${x} ${y - 7}L${c[0]} ${y - 24}V${c[1]}M${x} ${y + 7}L${e[0]} ${y + 24}V${e[1]}`) +
      path(`M${c[0]} ${y + 24}l-10 -1.5m10 1.5l-5.5 -8`) +
      `<text class="part" x="${x + 40}" y="${y + 4}">${p.id}</text>`;
  }
  const [[x1, y1], [x2, y2]] = at;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, length = Math.hypot(x2 - x1, y2 - y1);
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  const { half, art } = symbol(p);
  const vertical = x1 === x2;
  // LED arrows stick out to the side, so their labels sit further away.
  const lx = mx + (p.type === 'led' ? 34 : 22);
  const label = vertical
    ? `<text class="part" x="${lx}" y="${my - 3}">${p.id}</text><text class="value" x="${lx}" y="${my + 13}">${valueOf(p)}</text>${p.type === 'signal' ? `<text class="value" x="${lx}" y="${my + 29}">${si(p.wave.hz, 'Hz')}</text>` : ''}`
    : `<text class="part middle" x="${mx}" y="${my - 20}">${p.id} <tspan class="value">${valueOf(p)}</tspan></text>`;
  return `<g transform="translate(${mx} ${my}) rotate(${angle})">${path(`M${-length / 2} 0H${-half}M${half} 0H${length / 2}`)}${art}</g>${label}`;
}

/** A part's symbol on its own, for a button. */
export function icon(p: Part): string {
  const art = p.type === 'npn'
    ? path('M-22 0H-6M-6 -13V13M-6 -6L10 -15V-22M-6 6L10 15V22M10 15l-9 -1.5m9 1.5l-5 -7')
    : path(`M-30 0H${-symbol(p).half}M${symbol(p).half} 0H30`) + symbol(p).art;
  return `<svg class="icon" viewBox="-32 -24 64 48" aria-hidden="true">${art}</svg>`;
}

/** A small picture of a whole circuit. It says nothing to a screen reader, so put words next to it. */
export const thumb = (circuit: Circuit, lit: string[] = []) =>
  drawing(circuit, null, null, lit).replace('role="group" aria-label="Circuit diagram"', 'class="thumb" aria-hidden="true"').replace('0 0 360 320', '20 20 310 280');

/** A drawing to look at, with no test points to press. */
export const drawing = (...args: Parameters<typeof schematic>) =>
  schematic(...args).replaceAll(/ data-point="[^"]*" data-key="[^"]*" tabindex="0" role="button" aria-label="[^"]*"/g, '');

export function schematic({ board, layout }: Circuit, red: string | null, black: string | null, lit: string[] = [], heat: Record<string, number> = {}): string {
  const wires = layout.wires.map((w) => path('M' + w.map((p) => p.join(' ')).join('L'))).join('');
  const glow = board.filter((p) => lit.includes(p.id)).map((p) => {
    const [[x1, y1], [x2, y2]] = layout.parts[p.id];
    return `<circle class="glow" cx="${(x1 + x2) / 2}" cy="${(y1 + y2) / 2}" r="30"/>`;
  }).join('');
  const parts = glow + board.map((p) => drawPart(p, layout.parts[p.id])).join('');
  const most = Math.max(1, ...Object.values(heat));
  const points = Object.entries(layout.points).map(([name, { at: [x, y], label, side = 'right' }]) => {
    const [dx, dy, anchor] = side === 'left' ? [-14, 5, 'end'] : side === 'above' ? [0, -16, 'middle'] : side === 'below' ? [0, 25, 'middle'] : [14, 5, 'start'];
    const probes = [red === name && 'red', black === name && 'black'].filter(Boolean) as string[];
    const clips = probes.map((colour, i) => {
      const cx = probes.length === 2 ? x + (i ? 9 : -9) : x;
      return `<circle class="clip ${colour}" cx="${cx}" cy="${y}" r="9"/>`;
    }).join('');
    const where = probes.length ? `, ${probes.join(' and ')} probe here` : '';
    return `<g class="point" data-point="${name}" data-key="point-${name}" tabindex="0" role="button" aria-label="Test point ${label}${where}">
      ${heat[name] ? `<circle class="heat" cx="${x}" cy="${y}" r="${10 + 16 * (heat[name] / most)}"/>` : ''}
      <circle class="hit" cx="${x}" cy="${y}" r="24"/><circle class="pad" cx="${x}" cy="${y}" r="6"/>${clips}
      <text class="name" x="${x + dx}" y="${y + dy}" text-anchor="${anchor}">${label}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 360 320" role="group" aria-label="Circuit diagram">${wires}${parts}${points}</svg>`;
}
