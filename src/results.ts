/** What a teacher sees: the class at a glance, and a replay of each student's probes. */
import { follow, guided, type Taken } from './analysis.ts';
import type { Attempt, BoardRow } from './backend.ts';
import type { Circuit } from './circuits.ts';
import { formatValue, MODES, type Mode } from './game.ts';
import { html, put, raw, type Markup } from './html.ts';
import { drawing } from './schematic.ts';
import { story } from './story.ts';
import { answerText, count, duration, faultText, labelOf, modeName } from './words.ts';

export const readingsOf = (a: Attempt): Taken[] => a.steps.flatMap((s) =>
  s.kind === 'reading' ? [{ mode: s.mode as Mode, red: s.red!, black: s.black!, value: s.value ?? Infinity }] : []);
const middle = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor((v.length - 1) / 2)];

export interface View { board: BoardRow; circuit: Circuit; attempts: Attempt[]; above: Markup; tools?: Markup; remove?(attempt: string): void }

export function results(root: HTMLElement) {
  let view: View, facts: Markup, chosen: string | null = null, at = 0, timer = 0;
  const attempt = () => view.attempts.find((a) => a.id === chosen);
  const stop = () => { clearInterval(timer); timer = 0; };

  function summary(): Markup {
    const { attempts, board, circuit } = view;
    if (!attempts.length) return html`<p class="note">No one has started yet. Students appear here as soon as they open the link.</p>`;
    const done = attempts.filter((a) => a.finished_at), best = guided(circuit.id, board.fault);
    const wrong = new Map<string, number>();
    for (const a of attempts) for (const s of a.steps) if (s.kind === 'answer' && !s.correct) wrong.set(`${s.part} ${s.fault_kind}`, (wrong.get(`${s.part} ${s.fault_kind}`) ?? 0) + 1);
    const top = [...wrong].sort((a, b) => b[1] - a[1])[0];
    // Readings that could not rule anything out, across the class.
    const moves = attempts.flatMap((a) => follow(circuit.id, readingsOf(a), board.lit));
    const idle = moves.filter((m) => m.before === m.after && m.before > 1).length;
    return html`<p class="verdict right summary">${done.length} of ${attempts.length} solved.${top ? ` Most common wrong answer: ${answerText(top[0])}.` : ''}</p><dl class="facts">
      <div><dt>Solved</dt><dd>${done.length} of ${attempts.length}</dd></div>
      <div><dt>Typical readings to solve</dt><dd>${done.length ? middle(done.map((a) => readingsOf(a).length)) : '-'} <small>following the hints: ${best}</small></dd></div>
      <div><dt>Most common wrong answer</dt><dd>${top ? html`${answerText(top[0])} <small>${count(top[1], 'time')}</small>` : 'none'}</dd></div>
      <div><dt>Readings that ruled out nothing</dt><dd>${moves.length ? `${Math.round((idle / moves.length) * 100)}%` : '-'}</dd></div>
    </dl>`;
  }

  function table(): Markup {
    return html`<div class="scroll" tabindex="0" role="region" aria-label="Students"><table><caption class="sr">Students</caption>
      <thead><tr><th scope="col">Student</th><th scope="col">Result</th><th scope="col">Readings</th><th scope="col">Wrong answers</th><th scope="col">Time</th></tr></thead>
      <tbody>${view.attempts.map((a) => {
        const last = a.finished_at ?? a.steps.at(-1)?.at;
        return html`<tr class="${a.id === chosen ? 'chosen' : ''}"><th scope="row"><button type="button" class="link" data-pick="${a.id}" data-key="pick-${a.id}" aria-pressed="${String(a.id === chosen)}">${a.student}</button></th>
          <td>${a.finished_at ? 'Solved' : 'Not yet'}</td><td>${readingsOf(a).length}</td>
          <td>${a.steps.filter((s) => s.kind === 'answer' && !s.correct).length}</td>
          <td>${last ? duration(Date.parse(last) - Date.parse(a.started_at)) : '-'}</td></tr>`;
      })}</tbody></table></div>`;
  }

  function heat(): Markup {
    const touched: Record<string, number> = {};
    for (const a of view.attempts) for (const r of readingsOf(a)) for (const p of new Set([r.red, r.black])) if (p !== 'gnd') touched[p] = (touched[p] ?? 0) + 1;
    return html`<h2>Where the class looked</h2>
      <div class="sheet still">${raw(drawing(view.circuit, null, null, view.board.lit, touched))}</div>
      <p class="quiet">A bigger circle means more readings at that point. Ground is left out. Choose a student to replay their probes.</p>`;
  }

  function replay(a: Attempt): Markup {
    const { circuit, board } = view, step = a.steps[at], readings = readingsOf(a);
    if (!step) return html`<h2>${a.student}</h2><p class="note">${a.student} has opened the board but not taken a reading yet.</p>`;
    const index = a.steps.slice(0, at + 1).filter((s) => s.kind === 'reading').length - 1;
    const isReading = step.kind === 'reading', powered = !isReading || MODES.find((m) => m.id === step.mode)?.powered;
    return html`<h2 data-part="title">${a.student}, step ${at + 1} of ${a.steps.length}</h2>
      <div class="sheet still" data-part="drawing">${raw(drawing(circuit, isReading ? step.red : null, isReading ? step.black : null, powered ? board.lit : []))}</div>
      <div class="player">
        <output class="lcd" aria-live="polite" data-part="meter">
          <span class="digits">${isReading ? formatValue(step.mode as Mode, step.value ?? Infinity) : step.correct ? 'Correct' : 'Wrong'}</span>
          <span class="lcd-note">${isReading ? `${modeName(step.mode!)}, ${labelOf(circuit, step.red!)} to ${labelOf(circuit, step.black!)}` : `Answer: ${answerText(`${step.part} ${step.fault_kind}`)}`}</span>
        </output>
        <div class="row">
          <button type="button" data-go="back" data-key="back" aria-disabled="${String(!at)}">Back</button>
          <button type="button" data-go="play" data-key="play" data-part="play">${timer ? 'Pause' : 'Play'}</button>
          <button type="button" data-go="next" data-key="next" aria-disabled="${String(at >= a.steps.length - 1)}">Next</button>
        </div>
        <input type="range" data-key="seek" aria-label="Step" min="0" max="${a.steps.length - 1}" value="${at}">
      </div>
      ${readings.length ? html`<div data-part="story">${story(circuit, readings, board.lit, index)}</div>` : ''}
      <div class="row"><button type="button" class="plain" data-go="class" data-key="class">Back to the whole class</button>
        ${view.remove ? html`<button type="button" class="plain" data-go="remove" data-key="remove">Remove this attempt</button>` : ''}</div>`;
  }

  /** Keeps the current line of the list in sight. scrollIntoView would move the whole page on every step. */
  function keepInSight() {
    const now = root.querySelector<HTMLElement>('.story .now');
    if (now) now.parentElement!.scrollTop = now.offsetTop - now.parentElement!.offsetTop - 60;
  }

  /** Moves the replay one step without rebuilding its controls, so the slider can be dragged. */
  function patch(a: Attempt) {
    const next = document.createElement('template');
    next.innerHTML = replay(a).text;
    for (const part of root.querySelectorAll<HTMLElement>('#replay [data-part]')) {
      part.innerHTML = next.content.querySelector(`[data-part="${part.dataset.part}"]`)!.innerHTML;
    }
    for (const go of ['back', 'next']) {
      root.querySelector(`[data-go="${go}"]`)!.setAttribute('aria-disabled', next.content.querySelector(`[data-go="${go}"]`)!.getAttribute('aria-disabled')!);
    }
    root.querySelector<HTMLInputElement>('#replay input[type="range"]')!.value = String(at);
    keepInSight();
  }

  function render() {
    const { board, circuit } = view, a = attempt();
    put(root, html`<div class="results">
      <div class="left">${view.above}
        <h1>${board.title}</h1>
        <p>${circuit.name}. The planted fault: <b>${faultText(board.fault)}</b>.${board.accepted.length > 1 ? ` No meter reading can tell it from: ${board.accepted.slice(0, 6).map(answerText).join(', ')}. Any of these counts as right.` : ''}</p>
        ${facts}${view.attempts.length ? table() : ''}${view.tools ?? ''}</div>
      <div class="right" id="replay" data-of="${a?.id ?? ''}">${a ? replay(a) : heat()}</div>
    </div>`);
    keepInSight();
  }

  function go(step: number) {
    at = Math.max(0, Math.min(step, (attempt()?.steps.length ?? 1) - 1));
    if (at === (attempt()?.steps.length ?? 1) - 1) stop();
    const a = attempt();
    if (a && root.querySelector(`#replay[data-of="${a.id}"] .player`)) patch(a); else render();
  }

  root.onclick = (e) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-pick], [data-go]');
    if (!el) return;
    if (el.dataset.pick) {
      stop();
      chosen = el.dataset.pick;
      go(0);
      if (matchMedia('(max-width: 900px)').matches) root.querySelector('#replay')?.scrollIntoView({ block: 'start' });
      return;
    }
    const last = (attempt()?.steps.length ?? 1) - 1;
    switch (el.dataset.go) {
      case 'back': stop(); return go(at - 1);
      case 'next': stop(); return go(at + 1);
      case 'class': stop(); chosen = null; return render();
      case 'remove':
        if (view.remove && chosen && confirm(`Remove ${attempt()?.student}'s attempt? This cannot be undone.`)) { stop(); view.remove(chosen); }
        return;
      case 'play':
        if (timer) { stop(); return render(); }
        if (at >= last) at = 0;
        timer = window.setInterval(() => (root.isConnected && attempt() ? go(at + 1) : stop()), 1600);
        return last ? render() : stop();
    }
  };
  root.oninput = (e) => {
    const el = e.target as HTMLInputElement;
    if (el.type === 'range') { stop(); go(Number(el.value)); }
  };
  return {
    show(next: View) { view = next; facts = summary(); if (chosen && !attempt()) { stop(); chosen = null; } render(); },
    stop,
  };
}
