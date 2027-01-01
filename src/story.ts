/** The story of a run: what each reading ruled out. Students see it after solving, teachers in the replay. */
import { answersIn, follow, visible, type Taken } from './analysis.ts';
import type { Circuit } from './circuits.ts';
import { formatValue } from './game.ts';
import { html, type Markup } from './html.ts';
import { count, probeText } from './words.ts';

export function story(circuit: Circuit, readings: Taken[], lit: string[], current?: number): Markup {
  const total = answersIn(circuit.id, visible(circuit.id, lit)).length;
  const moves = follow(circuit.id, readings, lit);
  return html`<ol class="story" aria-label="What each reading ruled out">${moves.map((m, i) => {
    const gone = m.before - m.after;
    return html`<li class="${current === i ? 'now' : ''}" ${current === i ? html`aria-current="step"` : ''}>
      <div class="story-line"><span>${i + 1}. ${probeText(circuit, m.taken)}</span><b>${formatValue(m.taken.mode, m.taken.value)}</b></div>
      <div class="bar" aria-hidden="true"><i style="width:${(m.after / total) * 100}%"></i></div>
      <p>A healthy board reads ${formatValue(m.taken.mode, m.healthy)}. ${gone
        ? `This ruled out ${count(gone, 'suspect')}, leaving ${m.after}.`
        : m.before === 1 ? 'The fault was already certain.' : `The meter ruled out nothing here. ${m.before} suspects remain.`}
        ${m.better && !gone ? ` A stronger choice: ${probeText(circuit, m.better)}.` : ''}</p>
    </li>`;
  })}</ol>`;
}
