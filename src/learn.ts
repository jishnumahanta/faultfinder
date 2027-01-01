/** The learning path, one lesson's page, and the lab where students break parts themselves. */
import { healthyRow, lookup, rowOf, tableOf } from './analysis.ts';
import { PUZZLES } from './boards.ts';
import { CIRCUITS } from './circuits.ts';
import { formatValue } from './game.ts';
import { differs } from '../engine/puzzle.ts';
import { header } from './home.ts';
import { html, put, raw, type Markup } from './html.ts';
import { lesson } from './lesson.ts';
import { LESSONS, type Lesson } from './lessons.ts';
import { choices, kindLabel, partChoices } from './pick.ts';
import { plantable } from './plant.ts';
import { lessonsDone, nextLesson, rank, solvedBoards, stamped, days } from './progress.ts';
import { drawing, thumb } from './schematic.ts';
import { count, faultText, fill } from './words.ts';

export function rankCard(): Markup {
  const r = rank(), practisedOn = days().length;
  return html`<div class="rank"><div><small>Your rank</small><b>${r.name}</b></div>
    <div><small>Stars</small><b>${r.stars}</b></div><div><small>Days practised</small><b>${practisedOn}</b></div>
    <p>${r.next ? `${count(r.next.need, 'more star')} to ${r.next.name}. Solve boards to earn them.` : 'You hold the top rank.'}</p></div>`;
}

export function path(root: HTMLElement) {
  const done = lessonsDone(), solved = solvedBoards(), next = nextLesson(done);
  put(root, html`${header('#/learn')}<main class="page"><h1>Learn fault finding</h1>
    <p>Eight short lessons take you from your first reading to faults that look alike. Nothing is locked, so start wherever you like.</p>
    ${rankCard()}
    <p class="row">${next ? html`<a class="button" href="#/learn/${next.id}">${Object.keys(done).length ? 'Continue' : 'Start lesson 1'}: ${next.title}</a>` : html`<a class="button" href="#/practice">You finished every lesson. Practise</a>`}
      <a class="button plain" href="#/guide">Meter reference</a></p>
    <ol class="path">${LESSONS.map((l, i) => {
      const got = l.then.filter((id) => id in solved).length, state = stamped(l, done, solved) ? 'stamped' : done[l.id] ? 'done' : l === next ? 'next' : '';
      return html`<li class="${state}"><a href="#/learn/${l.id}"><span class="num">${state === 'stamped' ? '★' : done[l.id] ? '✓' : i + 1}</span>
        ${raw(thumb(l.circuit))}<div><small class="level">${l.level}</small><b>${l.title}</b><span>${l.goal}</span>
        <em>${stamped(l, done, solved) ? 'Skill stamp earned' : done[l.id] && l.then.length ? `Lesson done. Solve ${Math.min(3, l.then.length)} boards for the stamp (${got} so far)` : done[l.id] ? 'Done' : l.then.length ? `${l.then.length} practice boards` : ''}</em></div></a></li>`;
    })}</ol></main>`);
}

export function lessonPage(root: HTMLElement, data: Lesson) {
  const number = LESSONS.indexOf(data) + 1, following = LESSONS[number];
  put(root, html`${header('#/learn')}<main class="page"><p class="who"><a href="#/learn">All lessons</a> · Lesson ${number} of ${LESSONS.length} · ${data.level}</p>
    <h1>${data.title}</h1><p>${data.goal}</p><div id="lesson"></div>
    ${data.then.length ? html`<h2>Practise this skill</h2><p>Solve ${Math.min(3, data.then.length)} of these boards for the skill stamp.</p>
      <p class="todo">${PUZZLES.filter((p) => data.then.includes(p.id)).map((p) => html`<a href="#/board/${p.id}">${p.id in solvedBoards() ? '✓ ' : ''}${p.title}</a>`)}</p>` : ''}</main>`);
  lesson(root.querySelector('#lesson')!, data, () => {
    const boards = PUZZLES.filter((p) => data.then.includes(p.id));
    const solved = solvedBoards(), board = boards.find((p) => !(p.id in solved));
    return html`<div class="after"><h2 tabindex="-1">Lesson complete</h2><p class="row">
      ${board ? html`<a class="button" href="#/board/${board.id}">Try it alone: ${board.title}</a>` : ''}
      ${following ? html`<a class="button ${board ? 'plain' : ''}" href="#/learn/${following.id}">Next lesson: ${following.title}</a>` : html`<a class="button" href="#/practice">Practise</a>`}</p></div>`;
  });
}

/** Break any part and watch what changes. Nothing to guess, so everything is shown. */
export function lab(root: HTMLElement) {
  let circuit = CIRCUITS[0], pick = -1;
  const render = () => {
    const faults = plantable(circuit), fault = pick < 0 ? null : faults[pick];
    const row = fault ? rowOf(circuit.id, fault) : healthyRow(circuit.id), lit = tableOf(circuit.id).lit[row];
    const lamps = circuit.board.filter((p) => p.type === 'led').map((p) => p.id), signal = circuit.board.some((p) => p.type === 'signal');
    const points = Object.entries(circuit.layout.points).filter(([p]) => p !== 'gnd');
    put(root, html`${header('#/lab')}<main class="page"><h1>Break it</h1>
      <p>Pick a circuit, break a part and watch the voltages move. This is the quickest way to learn what each fault looks like.</p>
      <details class="picker card wide"><summary data-key="circuit">${raw(thumb(circuit))}<span><small>Circuit</small><b>${circuit.name}</b></span><i>Change</i></summary>
        <div class="circuits">${CIRCUITS.map((c) => html`<button type="button" data-circuit="${c.id}" data-key="circuit-${c.id}" aria-pressed="${String(c === circuit)}">${raw(thumb(c))}<b>${c.name}</b></button>`)}</div></details>
      <div class="plant"><div>
        <div class="sheet still">${raw(drawing(circuit, null, null, lit))}</div>
        <p class="state ${fault ? 'broken' : ''}">${fault ? `Broken: ${faultText(fault)}` : 'Healthy board'}${lamps.length ? `. Lit: ${lit.join(', ') || 'no lamp'}` : ''}</p>
        <p>${fill(circuit, circuit.about)}</p></div>
      <div class="card wide">
        ${choices('part', 'Break a part', [{ value: '', label: html`<b>None</b>` }, ...partChoices(circuit.board, faults.map((f) => f.part))], fault?.part ?? '')}
        ${fault ? choices('fault', 'How it fails', faults.flatMap((f, i) => (f.part === fault.part ? [{ value: String(i), label: kindLabel(f.kind, faultText(f).slice(f.part.length + 1)) }] : [])), String(pick)) : ''}
        <div class="scroll" tabindex="0" role="region" aria-label="Voltages to GND"><table><caption>Voltages to GND</caption>
          <thead><tr><th scope="col">Point</th><th scope="col">Healthy</th><th scope="col">Now</th></tr></thead>
          <tbody>${points.flatMap(([p, { label }]) => (signal ? ['dcv', 'acv'] as const : ['dcv'] as const).map((mode) => {
            const good = lookup(circuit.id, healthyRow(circuit.id), { mode, red: p, black: 'gnd' }), now = lookup(circuit.id, row, { mode, red: p, black: 'gnd' });
            const changed = differs(now, good);
            return html`<tr class="${changed ? 'chosen' : ''}"><th scope="row">${label}${signal ? (mode === 'dcv' ? ' DC' : ' AC') : ''}</th><td>${formatValue(mode, good)}</td><td>${formatValue(mode, now)}${changed ? html`<span class="sr"> changed</span>` : ''}</td></tr>`;
          }))}</tbody></table></div></div></div></main>`);
  };
  root.onchange = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name === 'part') pick = value ? plantable(circuit).findIndex((f) => f.part === value) : -1;
    if (name === 'fault') pick = Number(value);
    render();
  };
  root.onclick = (e) => {
    const other = (e.target as Element).closest<HTMLElement>('[data-circuit]');
    if (!other) return;
    circuit = CIRCUITS.find((c) => c.id === other.dataset.circuit)!;
    pick = -1;
    other.closest('details')!.open = false;
    render();
    root.querySelector<HTMLElement>('[data-key="circuit"]')!.focus({ preventScroll: true });
  };
  render();
}
