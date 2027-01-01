/** Picks the page from the address. Hash addresses work on any static host. */
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/atkinson-hyperlegible-mono';
import './style.css';
import { breakPart } from '../engine/faults.ts';
import { accepted, guided, lookup, nameOf, rowOf, tableOf } from './analysis.ts';
import { bench } from './bench.ts';
import { PUZZLES, type Puzzle } from './boards.ts';
import { guide, header, home, practice, type Shelf } from './home.ts';
import { html, put, say } from './html.ts';
import { formatValue } from './game.ts';
import { lab, lessonPage, path } from './learn.ts';
import { LESSONS } from './lessons.ts';
import { record, starsFor } from './progress.ts';
import { traces } from './scope.ts';
import { recall } from './store.ts';
import { story } from './story.ts';
import { count, faultText, fill, labelOf } from './words.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const solved = recall<Record<string, number>>('solved', {});
let visit = 0;
/** The group of boards last looked at, so "All boards" goes back to it. */
let shelf: Shelf | undefined;

function play(root: HTMLElement, puzzle: Puzzle) {
  const { circuit, fault } = puzzle, row = rowOf(circuit.id, fault), right = accepted(circuit.id, fault);
  put(root, html`${header('#/practice')}<main id="stage"></main>`);
  let screens: Record<string, number[]> | undefined;
  const number = PUZZLES.indexOf(puzzle) + 1;
  let wrong = 0, hinted = false;
  bench(root.querySelector('#stage')!, {
    circuit, title: puzzle.title, complaint: fill(circuit, puzzle.complaint, fault), lit: tableOf(circuit.id).lit[row], hints: true,
    above: html`<p class="who">Board ${number} of ${PUZZLES.length}</p>`,
    async read(probe) {
      screens ??= traces(breakPart(circuit.board, fault), circuit);
      return { value: lookup(circuit.id, row, probe), trace: screens[probe.red] ?? null };
    },
    answer: async (answer) => { const ok = right.includes(nameOf(answer)); if (!ok) wrong++; return ok; },
    onHint: () => (hinted = true),
    debrief(log) {
      const par = guided(circuit.id, fault), stars = starsFor(log.length, par, hinted, wrong);
      solved[puzzle.id] = Math.min(solved[puzzle.id] ?? Infinity, log.length);
      record(puzzle.id, log.length, { stars, hint: hinted, wrong });
      // Stay with the lesson that teaches this board until its boards are done.
      const taught = LESSONS.find((l) => l.then.includes(puzzle.id));
      const next = PUZZLES.find((p) => taught?.then.includes(p.id) && !(p.id in solved))
        ?? PUZZLES.find((p, i) => i >= number && !(p.id in solved)) ?? PUZZLES.find((p) => !(p.id in solved));
      return html`<div class="win" role="img" aria-label="${stars} of 3 stars">${[1, 2, 3].map((n) => html`<i class="${n <= stars ? 'on' : ''}">★</i>`)}</div>
        <h2>What was wrong</h2><p>${faultText(fault)}. ${fill(circuit, puzzle.debrief, fault)}</p>
        <h2>How you found it</h2><p>You took ${count(log.length, 'reading')}. ${guided(circuit.id, fault) ? `Following the hints takes ${guided(circuit.id, fault)}.` : 'On this board the lamps alone give the fault away, before any reading.'}</p>${story(circuit, log, tableOf(circuit.id).lit[row])}
        <p class="row">${next ? html`<a class="button" href="#/board/${next.id}">Next board</a>` : html`<b>You have fixed every board.</b>`} <a class="button plain" href="#/practice">All boards</a>${taught ? html` <a class="button plain" href="#/learn/${taught.id}">Lesson: ${taught.title}</a>` : ''}</p>`;
    },
  });
}

async function route() {
  const mine = ++visit, live = () => mine === visit;
  let [, page = '', id = ''] = location.hash.split('/');
  try { id = decodeURIComponent(id); } catch { page = id = ''; }
  // A fresh element for each page, so no page inherits another's listeners.
  const root = document.createElement('div');
  root.tabIndex = -1;
  app.replaceChildren(root);
  scrollTo(0, 0);
  // Keyboard and screen reader users start at the top of the new page, not where the old link was.
  if (mine > 1) root.focus({ preventScroll: true });
  const named = (title: string) => (document.title = title ? `${title} | Fault Finder` : 'Fault Finder: find the broken part');

  const token = new URLSearchParams(location.search).get('token');
  if (token) { named('New password'); return (await import('./teach.ts')).resetPage(root, token); }
  if (page === 'board') {
    const puzzle = PUZZLES.find((p) => p.id === id);
    if (puzzle) { named(puzzle.title); return play(root, puzzle); }
  }
  try {
    if (page === 'b' && id) { named('Shared board'); return await (await import('./shared.ts')).shared(root, id.trim().toUpperCase(), live); }
    if (page === 'teach') {
      named('Teachers');
      const pages = await import('./teach.ts');
      return await (id === 'new' || id === 'help' ? pages.teach(root, live, id) : id ? pages.watch(root, id, live) : pages.teach(root, live));
    }
    if (page === 'example') { named('Example class'); return (await import('./example.ts')).example(root); }
  } catch (e) {
    console.error(e);
    if (live()) put(root, html`${header('')}<main class="page"><h1>This page did not load</h1><p>Check your connection, then reload. The practice boards still work.</p><p><a class="button" href="#/practice">Practice boards</a></p></main>`);
    return;
  }
  if (page === 'guide') { named('Meter reference'); return put(root, guide()); }
  if (page === 'learn') {
    const data = LESSONS.find((l) => l.id === id);
    if (data) { named(data.title); return lessonPage(root, data); }
    named('Learn'); return path(root);
  }
  if (page === 'lab') { named('Break it'); return lab(root); }
  if (page === 'practice') {
    named('Practice boards');
    put(root, practice(solved, shelf));
    root.onclick = (e) => {
      const chosen = (e.target as Element).closest<HTMLElement>('[data-shelf]')?.dataset.shelf;
      if (chosen) put(root, practice(solved, (shelf = chosen as Shelf)));
    };
    return;
  }
  named('');
  put(root, home(solved));
  // The circuit on the front page is a real board, so one tap gives a real reading.
  const first = PUZZLES[0], row = rowOf(first.circuit.id, first.fault);
  const probe = (target: Element) => {
    const point = target.closest<HTMLElement>('.try [data-point]')?.dataset.point;
    if (!point || point === 'gnd') return;
    const meter = root.querySelector('#hero-meter')!, text = formatValue('dcv', lookup(first.circuit.id, row, { mode: 'dcv', red: point, black: 'gnd' }));
    meter.querySelector('.digits')!.textContent = text;
    meter.querySelector('.lcd-note')!.textContent = `${labelOf(first.circuit, point)} to GND. Open the board to find the fault.`;
    say(`${text} at ${labelOf(first.circuit, point)}`);
  };
  root.onclick = (e) => probe(e.target as Element);
  root.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { const t = e.target as Element; if (t.matches('[data-point]')) { e.preventDefault(); probe(t); } } };
  root.onsubmit = (e) => {
    e.preventDefault();
    const code = String(new FormData(e.target as HTMLFormElement).get('code')).replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (code) location.hash = `#/b/${code}`;
  };
}

addEventListener('hashchange', () => void route());
void route();
