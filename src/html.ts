/** Markup built from templates. Every value is escaped unless it is itself markup. */
export class Markup {
  readonly text: string;
  constructor(text: string) { this.text = text; }
}
export type Piece = string | number | boolean | null | undefined | Markup | Piece[];

const MARKS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const show = (v: Piece): string =>
  v instanceof Markup ? v.text
  : Array.isArray(v) ? v.map(show).join('')
  : v === null || v === undefined || typeof v === 'boolean' ? ''
  : String(v).replace(/[&<>"']/g, (c) => MARKS[c]);

export const html = (parts: TemplateStringsArray, ...values: Piece[]) =>
  new Markup(parts.reduce((out, part, i) => out + show(values[i - 1]) + part));
/** For markup this app made itself. Never pass anything a person typed. */
export const raw = (text: string) => new Markup(text);

/** Replaces what is on screen, keeping the keyboard focus, open panels and the scroll position of lists. */
export function put(root: Element, content: Markup) {
  const key = (document.activeElement as HTMLElement | null)?.dataset?.key;
  const slid = [...root.querySelectorAll('.modes, .story, .scroll')].map((el) => [el.scrollLeft, el.scrollTop]);
  const folds = [...root.querySelectorAll('details')].map((d) => d.open);
  root.innerHTML = content.text;
  root.querySelectorAll('details').forEach((d, i) => { if (i in folds) d.open = folds[i]; });
  // Sideways lists, such as the meter settings on a phone, stay where the person left them.
  root.querySelectorAll('.modes, .story, .scroll').forEach((el, i) => slid[i] && el.scrollTo(slid[i][0], slid[i][1]));
  if (key) root.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

/** Speaks to screen readers from a line that is never rebuilt, so nothing is missed. */
export function say(text: string) {
  const line = document.querySelector('#say');
  if (line) line.textContent = text;
}
