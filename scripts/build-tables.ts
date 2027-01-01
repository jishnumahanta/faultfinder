/** Writes src/tables.json. Run `npm run tables` after changing the engine or a circuit. */
import { writeFileSync } from 'node:fs';
import { buildTable } from '../engine/table.ts';
import { CIRCUITS } from '../src/circuits.ts';

const tables = Object.fromEntries(CIRCUITS.map((c) => [c.id, buildTable(c.board)]));
const text = Object.entries(tables).map(([id, t]) => {
  const rows = t.rows.map((r) => `   ${JSON.stringify(r)}`).join(',\n');
  return ` ${JSON.stringify(id)}: {\n  "faults": ${JSON.stringify(t.faults)},\n  "keys": ${JSON.stringify(t.keys)},\n  "lit": ${JSON.stringify(t.lit)},\n  "rows": [\n${rows}\n  ]\n }`;
}).join(',\n');
writeFileSync(new URL('../src/tables.json', import.meta.url), `{\n${text}\n}\n`);
console.log(Object.entries(tables).map(([id, t]) => `${id}: ${t.faults.length} faults, ${t.keys.length} probes`).join('\n'));
