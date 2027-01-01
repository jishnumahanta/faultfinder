/** Picks the page from the address. Hash addresses work on any static host. */
import './style.css';
import { breakPart } from '../engine/faults.ts';
import { accepted, guided, lookup, nameOf, rowOf, tableOf } from './analysis.ts';
import { bench } from './bench.ts';
import { PUZZLES, type Puzzle } from './boards.ts';
import { guide, header, home, practice, type Shelf } from './home.ts';
import { html, put } from './html.ts';
import { lesson } from './lesson.ts';
import { traces } from './scope.ts';
import { recall, remember } from './store.ts';
import { story } from './story.ts';
import { count, faultText, fill } from './words.ts';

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
  bench(root.querySelector('#stage')!, {
    circuit, title: puzzle.title, complaint: fill(circuit, puzzle.complaint, fault), lit: tableOf(circuit.id).lit[row], hints: true,
    above: html`<p class="who">Board ${number} of ${PUZZLES.length}</p>`,
    async read(probe) {
      screens ??= traces(breakPart(circuit.board, fault), circuit);
      return { value: lookup(circuit.id, row, probe), trace: screens[probe.red] ?? null };
    },
    answer: async (answer) => right.includes(nameOf(answer)),
    debrief(log) {
      solved[puzzle.id] = Math.min(solved[puzzle.id] ?? Infinity, log.length);
      remember('solved', solved);
      const next = PUZZLES.find((p, i) => i >= number && !(p.id in solved)) ?? PUZZLES.find((p) => !(p.id in solved));
      return html`<h2>What was wrong</h2><p>${faultText(fault)}. ${fill(circuit, puzzle.debrief, fault)}</p>
        <h2>How you found it</h2><p>You took ${count(log.length, 'reading')}. ${guided(circuit.id, fault) ? `Following the hints takes ${guided(circuit.id, fault)}.` : 'On this board the lamps alone give the fault away, before any reading.'}</p>${story(circuit, log, tableOf(circuit.id).lit[row])}
        <p class="row">${next ? html`<a class="button" href="#/board/${next.id}">Next board</a>` : html`<b>You have fixed every board.</b>`} <a class="button plain" href="#/practice">All boards</a></p>`;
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
      return await (id ? pages.watch(root, id, live) : pages.teach(root, live));
    }
    if (page === 'example') { named('Example class'); return (await import('./example.ts')).example(root); }
  } catch (e) {
    console.error(e);
    if (live()) put(root, html`${header('')}<main class="page"><h1>This page did not load</h1><p>Check your connection, then reload. The practice boards still work.</p><p><a class="button" href="#/practice">Practice boards</a></p></main>`);
    return;
  }
  if (page === 'guide') { named('How to probe'); put(root, guide()); return lesson(root.querySelector('#lesson')!); }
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
  root.onsubmit = (e) => {
    e.preventDefault();
    const code = String(new FormData(e.target as HTMLFormElement).get('code')).replace(/[^a-z0-9]/gi, '').toUpperCase();
    if (code) location.hash = `#/b/${code}`;
  };
}

addEventListener('hashchange', () => void route());
void route();
