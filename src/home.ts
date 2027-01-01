/** The front page and the guide. Plain strings, so the build also writes the front page into index.html. */
import { PUZZLES } from './boards.ts';
import { html, raw, type Markup } from './html.ts';
import { drawing } from './schematic.ts';

const LEVELS = { 1: 'Start here', 2: 'Harder', 3: 'Hard' } as const;

export const header = (page: string): Markup => html`<header>
  <a class="brand" href="#/">Fault Finder</a>
  <nav aria-label="Main">${[['#/practice', 'Practice'], ['#/guide', 'How to probe'], ['#/teach', 'Teachers']].map(([to, name]) =>
    html`<a href="${to}" ${page === to ? html`aria-current="page"` : ''}>${name}</a>`)}</nav>
</header>`;

export const boardList = (solved: Record<string, number>): Markup => html`${([1, 2, 3] as const).map((level) => html`
  <h3>${LEVELS[level]}</h3>
  <ul class="boards">${PUZZLES.filter((p) => p.level === level).map((p) => html`<li><a href="#/board/${p.id}">
    <b>${PUZZLES.indexOf(p) + 1}. ${p.title}</b><span>${p.complaint}</span>
    ${p.id in solved ? html`<em>Solved in ${solved[p.id]} ${solved[p.id] === 1 ? 'reading' : 'readings'}</em>` : ''}</a></li>`)}</ul>`)}`;

export function home(solved: Record<string, number>): Markup {
  const next = PUZZLES.find((p) => !(p.id in solved)) ?? PUZZLES[0], started = Object.keys(solved).length > 0;
  return html`${header('#/')}
  <main class="page">
    <section class="hero">
      <div><h1>This board is dead. Find the broken part.</h1>
      <p>Put a meter on a faulty circuit, read the voltages and work out what failed. It is practice for the part of electronics that lectures skip, with no lab, no parts and nothing to burn.</p>
      <p class="row"><a class="button" href="#/board/${next.id}">${started ? 'Next board' : 'Start with the first board'}</a> <a class="button plain" href="#/example">See what a teacher sees</a></p></div>
      <a class="sheet still picture" href="#/board/${PUZZLES[0].id}"><span class="sr">${PUZZLES[0].title}: open the first board</span>${raw(drawing(PUZZLES[0].circuit, null, null, ['D2']).replace('role="group" aria-label="Circuit diagram"', 'aria-hidden="true"'))}</a>
    </section>
    <section class="code-entry">
      <form class="join" data-form="join"><label for="code">Has your teacher given you a code?</label>
        <div class="row"><input id="code" name="code" required maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="8 letters and numbers"><button>Open</button></div>
        <p class="quiet">No code? <a href="#/b/TRYBOARD">Try a shared board</a>. The server keeps its answer.</p></form>
    </section>
    <section id="practice"><h2>Practice boards</h2><p>No account needed. Your progress stays in this browser.</p>${boardList(solved)}</section>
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

export const practice = (solved: Record<string, number>): Markup =>
  html`${header('#/practice')}<main class="page"><h1>Practice boards</h1><p>${Object.keys(solved).length} of ${PUZZLES.length} solved. Your progress stays in this browser.</p>${boardList(solved)}</main>`;

export const guide = (): Markup => html`${header('#/guide')}<main class="page text">
  <h1>How to probe a dead board</h1>
  <p>Finding a fault is not guessing. Every reading should rule something out.</p>
  <h2>1. Read the complaint</h2><p>What works, and what does not? If one lamp is lit, the supply is fine, and you can leave it alone.</p>
  <h2>2. Know what healthy looks like</h2><p>Before you touch a point, say what it should read. A reading only means something next to the one you expected.</p>
  <h2>3. Split the board in half</h2><p>Measure near the middle first. If that point is right, everything feeding it is working, so look after it. If it is too low, the fault is before it, or something after it is pulling it down. If it is too high, the path after it may be broken.</p>
  <h2>4. Volts first, then power off</h2><p>Voltages show where the trouble is. Then switch off and use resistance, diode test or continuity to show which part it is.</p>
  <h2>5. Prove it</h2><p>Ask what else could give the same readings. If anything could, take one more reading that tells them apart.</p>
  <h2>The meter settings</h2>
  <div class="scroll" tabindex="0" role="region" aria-label="Meter settings"><table><thead><tr><th scope="col">Setting</th><th scope="col">Power</th><th scope="col">What it tells you</th></tr></thead><tbody>
    <tr><th scope="row">DC volts</th><td>On</td><td>The steady voltage between the probes. Start here, with black on GND.</td></tr>
    <tr><th scope="row">AC volts</th><td>On</td><td>Only the part of the voltage that changes. Use it to follow a signal.</td></tr>
    <tr><th scope="row">Resistance</th><td>Off</td><td>How hard it is for current to pass. OL means no path. Other parts joined to the same points also count.</td></tr>
    <tr><th scope="row">Diode test</th><td>Off</td><td>A good diode reads about 0.5 to 0.7 V one way and OL the other. An LED reads more, often near 2 V.</td></tr>
    <tr><th scope="row">Continuity</th><td>Off</td><td>Beeps below 30 Ω. Quick for finding a short.</td></tr></tbody></table></div>
  <h2>What a broken part looks like</h2>
  <ul class="plainlist"><li><b>Open:</b> no current can pass, as if the part were missing.</li><li><b>Shorted:</b> both ends are joined, so they sit at almost the same voltage.</li><li><b>Wrong value:</b> the part works, but it is ten times too large or too small.</li><li><b>Leaking:</b> a capacitor that should block a steady current lets some through.</li></ul>
  <p><a class="button" href="#/practice">Try a board</a></p>
</main>`;
