/** The teacher's area: sign in, plant a fault, share it, open a class. */
import qrcode from 'qrcode-generator';
import { accepted, healthyRow, lookup, guided, rowOf, tableOf } from './analysis.ts';
import * as api from './backend.ts';
import { PUZZLES } from './boards.ts';
import { CIRCUITS } from './circuits.ts';
import { formatValue } from './game.ts';
import { header } from './home.ts';
import { html, put, raw, type Markup } from './html.ts';
import { boardFor, plantable } from './plant.ts';
import { recall, remember } from './store.ts';
import { results } from './results.ts';
import { choices, kindLabel, partChoices } from './pick.ts';
import { drawing, thumb } from './schematic.ts';
import { answerText, count, faultText, fill } from './words.ts';

const linkTo = (code: string) => `${location.origin}${location.pathname}#/b/${code}`;
const page = (root: HTMLElement, content: Markup) => put(root, html`${header('#/teach')}<main class="page">${content}</main>`);
export type Tab = 'boards' | 'new' | 'help';
const subnav = (at: Tab | 'class') => html`<nav class="subnav" aria-label="Teacher pages">${[['#/teach', 'My boards', 'boards'], ['#/teach/new', 'New board', 'new'], ['#/example', 'Example class', 'example'], ['#/teach/help', 'Help', 'help']].map(([to, name, id]) =>
  html`<a href="${to}" ${id === at ? html`aria-current="page"` : ''}>${name}</a>`)}</nav>`;

const help = (): Markup => html`<h1>Help for teachers</h1>
  <ul class="tiles">
    <li><h2>Make a board</h2><p>Pick a circuit, break one part and write what a user would report. Or start from a ready-made board and change it.</p></li>
    <li><h2>Share it</h2><p>Send the link, or show the QR code on the screen. Students write a first name and start. They need no account.</p></li>
    <li><h2>What students see</h2><p>Your title, your complaint and the circuit. Never the fault. Every reading is fetched from the server one at a time.</p></li>
    <li><h2>Solved</h2><p>How many students named the fault, out of those who opened the board.</p></li>
    <li><h2>Readings to solve</h2><p>The middle number of readings among students who solved it, next to what a careful search needs.</p></li>
    <li><h2>Readings that ruled out nothing</h2><p>Probes that could not narrow the suspects. A high share is a good topic for discussion.</p></li>
    <li><h2>Where the class looked</h2><p>A bigger circle means more readings at that point. Choose a student to replay their search step by step.</p></li>
    <li><h2>Privacy and limits</h2><p>Only the name a student types is kept. Delete an attempt or a board at any time. 50 boards and 200 students a board.</p></li>
  </ul>
  <p class="row"><a class="button" href="#/teach/new">Make a board</a></p>`;
const problem = (error: string) => (error ? html`<p class="verdict wrong" role="alert">${error}</p>` : '');

function shareBox(code: string): Markup {
  const qr = qrcode(0, 'M');
  qr.addData(linkTo(code));
  qr.make();
  return html`<div class="share"><div class="qr" role="img" aria-label="QR code for the board's link">${raw(qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }))}</div>
    <div><p>Code: <b class="code">${code}</b></p><p class="address">${linkTo(code)}</p>
    <button type="button" data-copy="${linkTo(code)}" data-key="copy">Copy the link</button></div></div>`;
}

/** Copies a link and says so on the button. */
async function copy(button: HTMLElement) {
  const before = button.textContent;
  try { await navigator.clipboard.writeText(button.dataset.copy!); button.textContent = 'Copied'; }
  catch { button.textContent = 'Copy did not work. Select the link above.'; }
  setTimeout(() => (button.textContent = before), 2500);
}

function signInPage(root: HTMLElement, done: () => void) {
  let fresh = !recall('teacher', false), error = '', email = '', busy = false, sent = false;
  const render = () => page(root, html`${subnav('boards')}<h1>Teachers</h1>
    <p>Plant a fault in a circuit, share it with a class, and replay how each student looked for it. Students never need an account.</p>
    <p><a href="#/example">See an example class first</a>, with no account.</p>
    <form class="card" data-form="sign"><h2>${fresh ? 'Create a teacher account' : 'Sign in'}</h2>
      <label for="email">Email</label><input id="email" name="email" type="email" required autocomplete="email" value="${email}">
      <label for="password">Password</label><input id="password" name="password" type="password" required minlength="8" autocomplete="${fresh ? 'new-password' : 'current-password'}">
      ${fresh ? html`<p class="quiet">At least 8 characters. The email is only used to sign in.</p>` : ''}
      ${sent ? html`<p class="verdict right" role="status">If this email has an account, a link to set a new password is on its way. Use it soon, because it expires.</p>` : ''}
      ${problem(error)}
      <button ${busy ? html`disabled` : ''}>${fresh ? 'Create account' : 'Sign in'}</button>
      ${fresh ? '' : html`<button type="button" class="plain" data-do="forgot" data-key="forgot">Forgot password</button>`}
      <button type="button" class="plain" data-do="switch" data-key="switch">${fresh ? 'I already have an account' : 'I need an account'}</button></form>`);
  render();
  root.onclick = async (e) => {
    const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!what) return;
    const field = root.querySelector<HTMLInputElement>('#email')!;
    email = field.value; error = ''; sent = false;
    if (what === 'switch') fresh = !fresh;
    else if (!field.reportValidity()) return;
    else try { await api.askForReset(email); sent = true; } catch (err) { error = (err as Error).message; }
    if (root.isConnected) render();
  };
  root.onsubmit = async (e) => {
    const form = e.target as HTMLFormElement;
    if (form.dataset.form !== 'sign') return;
    e.preventDefault();
    const data = new FormData(form), password = String(data.get('password'));
    email = String(data.get('email')); busy = true; error = '';
    form.querySelector('button')!.disabled = true;
    try { await (fresh ? api.signUp : api.signIn)(email, password); remember('teacher', true); return done(); }
    catch (err) { error = (err as Error).message; }
    busy = false;
    render();
  };
}

/** Opened from the link in a password email. */
export function resetPage(root: HTMLElement, token: string) {
  const render = (error = '') => page(root, html`<h1>Set a new password</h1><form class="card" data-form="reset">
    <label for="password">New password</label><input id="password" name="password" type="password" required minlength="8" autocomplete="new-password">
    <p class="quiet">At least 8 characters.</p>${problem(error)}<button>Save the password</button></form>
    <p><a href="${location.pathname}#/teach">Back to sign in</a></p>`);
  render();
  root.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api.resetPassword(token, String(new FormData(e.target as HTMLFormElement).get('password')));
      // Leaves the used token out of the address.
      location.replace(`${location.pathname}#/teach`);
    } catch (err) { render((err as Error).message); }
  };
}

export async function teach(root: HTMLElement, live: () => boolean, tab: Tab = 'boards') {
  if (tab === 'help') return page(root, html`${subnav('help')}${help()}`);
  page(root, html`<p class="note">Checking your sign-in.</p>`);
  let who, boards: Awaited<ReturnType<typeof api.myBoards>>;
  try {
    who = await api.teacher();
    if (!live()) return;
    if (!who) return signInPage(root, () => live() && teach(root, live, tab));
    boards = await api.myBoards();
  } catch (e) {
    return live() && page(root, html`${subnav(tab)}<h1>Teachers</h1>${problem((e as Error).message)}<p><a href="#/example">See an example class</a>, which works without a connection to the server.</p>`);
  }
  if (!live()) return;

  let circuit = CIRCUITS[0], faults = plantable(circuit), pick = 0, title = '', complaint = '', error = '', made: api.BoardRow | null = null;

  function preview(): Markup {
    const fault = faults[pick], row = rowOf(circuit.id, fault), same = accepted(circuit.id, fault), lamps = circuit.board.filter((p) => p.type === 'led').map((p) => p.id);
    const signal = circuit.board.some((p) => p.type === 'signal'), lit = tableOf(circuit.id).lit[row];
    const at = (r: number, mode: 'dcv' | 'acv', red: string) => formatValue(mode, lookup(circuit.id, r, { mode, red, black: 'gnd' }));
    return html`<div class="sheet still">${raw(drawing(circuit, null, null, lit))}</div>
      <p>${fill(circuit, circuit.about)}</p>
      <div class="scroll" tabindex="0" role="region" aria-label="Voltages to GND"><table><caption>Voltages to GND, to help you write the complaint</caption>
        <thead><tr><th scope="col">Point</th><th scope="col">Healthy</th><th scope="col">With this fault</th></tr></thead>
        <tbody>${Object.entries(circuit.layout.points).filter(([p]) => p !== 'gnd').flatMap(([p, { label }]) => (signal ? ['dcv', 'acv'] as const : ['dcv'] as const).map((mode) =>
          html`<tr><th scope="row">${label}${signal ? (mode === 'dcv' ? ' DC' : ' AC') : ''}</th><td>${at(healthyRow(circuit.id), mode, p)}</td><td>${at(row, mode, p)}</td></tr>`))}</tbody></table></div>
      <p class="quiet">${lamps.length ? `Lit with this fault: ${lit.join(', ') || 'no lamp'}. ` : ''}The guided readings that prove this fault: ${guided(circuit.id, fault)}.${same.length > 1 ? ` No meter reading can separate these, so each counts as right: ${same.map(answerText).join(', ')}.` : ''}</p>`;
  }

  /** A ready-made board fills in everything, and the teacher can still change it. */
  function use(id: string) {
    const p = PUZZLES.find((x) => x.id === id)!;
    circuit = p.circuit; faults = plantable(circuit);
    pick = Math.max(0, faults.findIndex((f) => JSON.stringify(f) === JSON.stringify(p.fault)));
    title = p.title; complaint = fill(circuit, p.complaint, p.fault);
  }

  const listPage = () => {
    const attempts = boards.flatMap((b) => b.attempts), solved = attempts.filter((a) => a.finished_at).length;
    return html`<div class="title-row"><h1>My boards</h1><p class="quiet">${who.email} <button type="button" class="link" data-do="out" data-key="out">Sign out</button></p></div>
      ${boards.length ? html`<dl class="facts three"><div><dt>Boards</dt><dd>${boards.length}</dd></div><div><dt>Student attempts</dt><dd>${attempts.length}</dd></div><div><dt>Solved</dt><dd>${solved}</dd></div></dl>
        <p class="row"><a class="button" href="#/teach/new">Make a new board</a></p>
        <ul class="boards mine">${boards.map((b) => {
          const c = CIRCUITS.find((x) => x.id === b.circuit_id);
          return html`<li><a href="#/teach/${b.id}">${c ? raw(thumb(c)) : ''}<b>${b.title}</b><span>${faultText(b.fault)}. Code ${b.code}.</span>
            <em>${b.attempts.length ? `${b.attempts.filter((a) => a.finished_at).length} of ${b.attempts.length} solved` : 'No students yet'}${b.is_open ? '' : ', closed'}</em></a>
            <button type="button" class="plain" data-copy="${linkTo(b.code)}" data-key="copy-${b.id}">Copy the link</button></li>`;
        })}</ul>`
        : html`<p>You have no boards yet. It takes about a minute to make one.</p>
          <ol class="steps"><li><b>Break a part.</b> Choose a circuit and what fails.</li><li><b>Share the link.</b> Students need no account.</li><li><b>Watch them think.</b> Replay every probe.</li></ol>
          <p class="row"><a class="button" href="#/teach/new">Make your first board</a> <a class="button plain" href="#/example">See an example class</a></p>`}`;
  };

  const newPage = () => html`<h1>New board</h1>
    ${made ? html`<section class="card wide made"><h2>${made.title} is ready</h2><p>Students open the link, write a name and start. Show the QR code on a screen, or send the link.</p>${shareBox(made.code)}
      <p class="row"><a class="button" href="#/teach/${made.id}">Watch this board</a></p></section>` : ''}
    <div class="plant"><form class="card wide" data-form="plant">
      <h2><span class="n">1</span> Start here</h2>
      <p class="quiet">Start from a ready-made board, or choose your own circuit.</p>
      <details class="picker templates"><summary data-key="template"><span><b>Use a ready-made board</b><small>${PUZZLES.length} to choose from. Their answers are public in Practice.</small></span><i>Choose</i></summary>
        <div class="list">${PUZZLES.map((p) => html`<button type="button" data-template="${p.id}" data-key="t-${p.id}"><b>${p.title}</b><small>${p.circuit.name}</small></button>`)}</div></details>
      <details class="picker"><summary data-key="circuit">${raw(thumb(circuit))}<span><small>Circuit</small><b>${circuit.name}</b></span><i>Change</i></summary>
        <div class="circuits">${CIRCUITS.map((c) => html`<button type="button" data-circuit="${c.id}" data-key="circuit-${c.id}" aria-pressed="${String(c === circuit)}">${raw(thumb(c))}<b>${c.name}</b><small>${count(plantable(c).length, 'fault')}</small></button>`)}</div></details>
      <h2><span class="n">2</span> Break a part</h2>
      ${choices('part', 'Break this part', partChoices(circuit.board, faults.map((f) => f.part)), faults[pick].part)}
      ${choices('fault', 'How it fails', faults.flatMap((f, i) => (f.part === faults[pick].part ? [{ value: String(i), label: kindLabel(f.kind, faultText(f).slice(f.part.length + 1)) }] : [])), String(pick))}
      <h2><span class="n">3</span> Write the complaint</h2>
      <label for="title">Title</label><input id="title" name="title" data-key="title" required maxlength="80" value="${title}" placeholder="One lamp is out">
      <label for="complaint">What the user reports</label><textarea id="complaint" name="complaint" data-key="complaint" required maxlength="400" rows="3" placeholder="D2 lights up. D1 stays dark.">${complaint}</textarea>
      <p class="quiet">Write the symptom, not the cause. Students read this first. The table beside shows what changed.</p>
      <h2><span class="n">4</span> Make and share</h2>
      ${problem(error)}<button data-key="plant">Make the board</button></form>
      <div>${preview()}</div></div>`;

  const render = () => page(root, html`${subnav(tab)}${tab === 'new' ? newPage() : listPage()}`);
  render();

  root.onclick = async (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-copy], [data-do]');
    if (el?.dataset.copy) return copy(el);
    const template = (e.target as Element).closest<HTMLElement>('[data-template]');
    if (template) {
      use(template.dataset.template!);
      template.closest('details')!.open = false;
      render();
      return root.querySelector<HTMLElement>('[data-key="template"]')!.focus();
    }
    const other = (e.target as Element).closest<HTMLElement>('[data-circuit]');
    if (other) {
      circuit = CIRCUITS.find((c) => c.id === other.dataset.circuit)!;
      faults = plantable(circuit);
      pick = 0;
      other.closest('details')!.open = false;
      render();
      const chosen = root.querySelector<HTMLElement>('[data-key="circuit"]')!;
      chosen.focus({ preventScroll: true });
      return chosen.scrollIntoView({ block: 'nearest' });
    }
    if (el?.dataset.do === 'out') {
      try { await api.signOut(); if (live()) void teach(root, live, tab); } catch (err) { error = (err as Error).message; render(); }
    }
  };
  root.onchange = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name === 'part') pick = faults.findIndex((f) => f.part === value);
    if (name === 'fault') pick = Number(value);
    if (name === 'part' || name === 'fault') render();
  };
  root.oninput = (e) => {
    const { name, value } = e.target as HTMLInputElement;
    if (name === 'title') title = value;
    if (name === 'complaint') complaint = value;
  };
  root.onsubmit = async (e) => {
    const form = e.target as HTMLFormElement;
    if (form.dataset.form !== 'plant') return;
    e.preventDefault();
    form.querySelector<HTMLButtonElement>('[data-key="plant"]')!.disabled = true;
    error = '';
    // Read from the form, because autofill can set a box without telling the page.
    const typed = new FormData(form);
    title = String(typed.get('title')).trim();
    complaint = String(typed.get('complaint')).trim();
    try {
      if (!title || !complaint) throw new Error('Write a title and what the user reports.');
      made = await api.plant(boardFor(circuit, faults[pick], title, complaint));
      boards.unshift({ ...made, attempts: [] });
      title = complaint = '';
    } catch (err) { error = (err as Error).message; }
    if (!live()) return;
    render();
    if (!error) root.querySelector('.made')?.scrollIntoView({ block: 'start' });
  };
}

/** With no new probes and no one at the page for this long, it stops asking. A forgotten tab would use up the free plan's database time. */
const IDLE = 10 * 60_000;

/** One board's class. Looks for new probes every 15 seconds while the page is on screen and in use. */
export async function watch(root: HTMLElement, id: string, live: () => boolean) {
  page(root, html`<p class="note">Opening the class.</p>`);
  let stage: HTMLElement | null = null, screen: ReturnType<typeof results> | null = null, last = '', active = Date.now();
  const refresh = async (): Promise<void> => {
    const board = await api.oneBoard(id), circuit = CIRCUITS.find((c) => c.id === board?.circuit_id);
    if (!live()) return;
    if (!board || !circuit) return page(root, html`<h1>This board is not in your account</h1><p>It may have been deleted, or you may be signed in with another email. <a href="#/teach">My boards</a></p>`);
    const attempts = await api.attemptsOn(id);
    if (!live()) return;
    if (!stage) {
      put(root, html`${header('#/teach')}<main id="stage"></main>`);
      stage = root.querySelector('#stage')!;
      screen = results(stage);
    }
    const now = JSON.stringify([board, attempts]);
    if (now === last) return;
    last = now;
    active = Date.now();
    screen!.show({
      board, circuit, attempts,
      above: html`${subnav('class')}<p class="status ${board.is_open ? 'open' : ''}">${board.is_open ? 'Open to students' : 'Closed'} · Code <b class="code">${board.code}</b></p>
        <p class="row"><button type="button" class="plain" data-copy="${linkTo(board.code)}" data-key="copy-top">Copy the link</button><button type="button" class="plain" data-board="project" data-key="project">Show the QR code full screen</button></p>
        <dialog class="projector" aria-label="QR code for students">${shareBox(board.code)}<form method="dialog"><button>Close</button></form></dialog>`,
      tools: html`<details class="card" ${attempts.length ? '' : html`open`}><summary>Share this board</summary>${shareBox(board.code)}</details>
        <p class="row"><button type="button" class="plain" data-board="toggle" data-key="toggle">${board.is_open ? 'Close to new readings' : 'Open again'}</button>
        ${attempts.length ? html`<button type="button" class="plain" data-board="clear" data-key="clear">Remove all attempts</button>` : ''}
        <button type="button" class="plain" data-board="delete" data-key="delete">Delete this board</button></p>`,
      remove: (attempt) => void act(() => api.removeAttempt(attempt)),
    });
    stage.dataset.open = String(board.is_open);
  };
  const act = async (work: () => Promise<void>) => {
    try { await work(); await refresh(); } catch (e) { if (live()) alert((e as Error).message); }
  };
  try { await refresh(); } catch (e) { return live() && page(root, html`<h1>The class did not open</h1>${problem((e as Error).message)}<p><a href="#/teach">My boards</a></p>`); }

  root.onclick = async (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-copy], [data-board]');
    if (el?.dataset.copy) return copy(el);
    if (el?.dataset.board === 'project') return root.querySelector<HTMLDialogElement>('.projector')?.showModal();
    if (el?.dataset.board === 'toggle') return act(() => api.setOpen(id, stage?.dataset.open !== 'true'));
    if (el?.dataset.board === 'clear' && confirm('Remove every student attempt on this board? This cannot be undone.')) return act(() => api.removeAttempts(id));
    if (el?.dataset.board === 'delete' && confirm('Delete this board and every student attempt on it? This cannot be undone.')) {
      try { await api.removeBoard(id); location.hash = '#/teach'; } catch (err) { alert((err as Error).message); }
    }
  };
  const look = () => refresh().catch(() => { /* The next round tries again. */ });
  const paused = () => stage?.querySelector('[data-paused]');
  const wake = () => {
    active = Date.now();
    if (!paused()) return;
    paused()!.remove();
    void look();
  };
  const timer = setInterval(() => {
    if (!live()) {
      clearInterval(timer);
      for (const type of ['pointerdown', 'keydown']) removeEventListener(type, wake);
      screen?.stop();
      return;
    }
    if (document.hidden || paused()) return;
    if (Date.now() - active < IDLE) return void look();
    stage?.insertAdjacentHTML('afterbegin', '<p class="note" role="status" data-paused>Updates are paused, because nothing has happened for 10 minutes. Click anywhere or press a key to go on.</p>');
  }, 15_000);
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, wake);
}
