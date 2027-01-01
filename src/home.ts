/** The front page, the board list and the guide. Plain strings, so the build also writes the front page into index.html. */
import { rowOf, tableOf } from './analysis.ts';
import { PUZZLES, type Puzzle } from './boards.ts';
import { CIRCUITS } from './circuits.ts';
import { html, raw, type Markup } from './html.ts';
import { schematic, thumb } from './schematic.ts';
import { count, fill } from './words.ts';
import { lessonsDone, marks } from './progress.ts';

type Solved = Record<string, number>;
/** The groups on the practice page. */
const SHELVES = { 1: 'Start here', 2: 'Harder', 3: 'Hard', all: 'All' } as const;
export type Shelf = `${keyof typeof SHELVES}`;
const on = (shelf: Shelf) => PUZZLES.filter((p) => shelf === 'all' || String(p.level) === shelf);
const nextOf = (solved: Solved) => PUZZLES.find((p) => !(p.id in solved)) ?? PUZZLES[0];

export const header = (page: string): Markup => html`<header>
  <a class="brand" href="#/">Fault Finder</a>
  <nav aria-label="Main">${[['#/learn', 'Learn'], ['#/practice', 'Practice'], ['#/lab', 'Lab'], ['#/teach', 'Teachers']].map(([to, name]) =>
    html`<a href="${to}" ${page === to ? html`aria-current="page"` : ''}>${name}</a>`)}</nav>
</header>`;

const litOn = (p: Puzzle) => tableOf(p.circuit.id).lit[rowOf(p.circuit.id, p.fault)];
const cards = (list: Puzzle[], solved: Solved): Markup => html`<ul class="boards pictured">${list.map((p) => html`<li><a href="#/board/${p.id}">
  ${raw(thumb(p.circuit, litOn(p)))}<div><b>${PUZZLES.indexOf(p) + 1}. ${p.title}</b><span>${fill(p.circuit, p.complaint, p.fault)}</span>
  <small>${p.circuit.name}</small>${p.id in solved ? html`<em>${marks()[p.id] ? html`<span class="stars">${'★'.repeat(marks()[p.id].stars)}</span> ` : ''}Solved in ${count(solved[p.id], 'reading')}</em>` : ''}</div></a></li>`)}</ul>`;

export function home(solved: Solved): Markup {
  const next = nextOf(solved), started = Object.keys(solved).length > 0;
  return html`${header('#/')}
  <main class="page">
    <section class="hero">
      <div><h1>This board is dead. Find the broken part.</h1>
      <p>Put a meter on a faulty circuit, read the voltages and work out what failed. It is practice for the part of electronics that lectures skip, with no lab, no parts and nothing to burn.</p>
      <p class="row"><a class="button" href="#/learn">${started || Object.keys(lessonsDone()).length ? 'Continue learning' : 'Learn from zero'}</a> <a class="button plain" href="#/board/${next.id}">${started ? 'Next board' : 'Jump to a board'}</a></p>
      <p class="quiet"><a href="#/example">Teacher? See what you would see</a></p></div>
      <div class="try"><div class="sheet">${raw(schematic(PUZZLES[0].circuit, null, 'gnd', ['D2']))}</div>
        <p class="lcd" id="hero-meter"><span class="digits">- - -</span><span class="lcd-note">Try it: tap a yellow point to measure it.</span></p></div>

    </section>
    <section class="code-entry">
      <form class="join" data-form="join"><label for="code">Has your teacher given you a code?</label>
        <div class="row"><input id="code" name="code" required maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8 letters and numbers"><button>Open</button></div>
        <p class="quiet">No code? <a href="#/b/TRYBOARD">Try a shared board</a>. The server keeps its answer.</p></form>
    </section>
    <section id="practice"><h2>${PUZZLES.length} practice boards, ${CIRCUITS.length} circuits</h2><p>From a dark lamp to an amplifier that distorts. No account needed.</p>
      ${cards(PUZZLES.slice(PUZZLES.indexOf(next)).filter((p) => !(p.id in solved) || p === next).slice(0, 3), solved)}
      <p class="row"><a class="button" href="#/practice">See all the boards</a> <a class="button plain" href="#/lab">Break parts in the lab</a></p></section>
    <section class="teachers"><h2>For a class</h2>
      <ol class="steps">
        <li><b>Break something.</b> Choose a circuit and the part that fails. Fault Finder checks that a meter can find it.</li>
        <li><b>Share the link.</b> Students open it on a phone and write a name. They need no account, and the answer is never sent to their device.</li>
        <li><b>Watch how they think.</b> Replay every probe, and see which readings narrowed the fault down and which told them nothing.</li>
      </ol>
      <p class="row"><a class="button" href="#/teach">Plant a fault</a> <a class="button plain" href="#/example">See an example class</a></p>
    </section>
  </main>
  <footer><p>The circuits are simulated. Readings are close to what a real meter shows, but a real board has more ways to fail.</p></footer>`;
}

export function practice(solved: Solved, shelf: Shelf = String(nextOf(solved).level) as Shelf): Markup {
  const fixed = (list: Puzzle[]) => list.filter((p) => p.id in solved).length, all = fixed(PUZZLES);
  return html`${header('#/practice')}<main class="page"><h1>Practice boards</h1>
    <p>${all} of ${PUZZLES.length} solved. Your progress stays in this browser.</p>
    <div class="progress" aria-hidden="true"><i style="width:${(100 * all) / PUZZLES.length}%"></i></div>
    <div class="shelves" role="group" aria-label="Difficulty">${(Object.keys(SHELVES) as Shelf[]).sort((a, b) => Number(a === 'all') - Number(b === 'all')).map((s) =>
      html`<button type="button" data-shelf="${s}" data-key="shelf-${s}" aria-pressed="${String(s === shelf)}"><b>${SHELVES[s]}</b> <small>${fixed(on(s))} of ${on(s).length}</small></button>`)}</div>
    ${cards(on(shelf), solved)}</main>`;
}

const setting = (name: string, power: boolean, text: string) =>
  html`<li><h3>${name}</h3><span class="tag ${power ? 'on' : ''}">Power ${power ? 'on' : 'off'}</span><p>${text}</p></li>`;

export const guide = (): Markup => html`${header('#/guide')}<main class="page">
  <h1>Meter reference</h1>
  <p>Keep this handy while you practise. To learn by doing, take the lessons.</p>
  <p class="row"><a class="button" href="#/learn">Go to the lessons</a></p>
  <section><h2>The same method works on any board</h2>
    <ol class="steps">
      <li><b>Read the complaint.</b> What still works? If one lamp is lit, the supply is good.</li>
      <li><b>Say what you expect.</b> A reading only means something next to the one a healthy board gives.</li>
      <li><b>Start in the middle.</b> If that point is right, look after it. If it is wrong, look at what feeds it and what loads it.</li>
      <li><b>Volts first, then power off.</b> Volts show where the trouble is. Resistance, diode test and continuity show which part.</li>
      <li><b>Prove it.</b> Could another fault give the same readings? Take one more that tells them apart.</li>
    </ol></section>
  <section><h2>The meter settings</h2>
    <ul class="tiles">
      ${setting('DC volts', true, 'The steady voltage between the probes. Start here, with black on GND.')}
      ${setting('AC volts', true, 'Only the part of the voltage that changes. Use it to follow a tone or find a hum.')}
      ${setting('Resistance', false, 'How hard it is for current to pass. OL means no path. Other parts joined to the same points also count.')}
      ${setting('Diode test', false, 'A good diode reads about 0.5 to 0.7 V one way and OL the other. An LED often reads near 2 V.')}
      ${setting('Continuity', false, 'Beeps below 30 Ω. The quick way to find a short.')}
    </ul></section>
  <section><h2>Four ways a part fails</h2>
    <ul class="tiles">
      <li><h3>Open</h3><p>No current can pass, as if the part were missing.</p></li>
      <li><h3>Shorted</h3><p>Its ends are joined, so they sit at almost the same voltage.</p></li>
      <li><h3>Wrong value</h3><p>It works, but it is ten times too large or too small.</p></li>
      <li><h3>Leaking</h3><p>A capacitor that should block a steady current lets some through.</p></li>
    </ul>
    <p class="row"><a class="button" href="#/practice">Try a practice board</a></p></section>
</main>`;
