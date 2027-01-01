/** What a student has done, kept in this browser: stars, finished lessons and days practised. */
import { LESSONS, type Lesson } from './lessons.ts';
import { recall, remember } from './store.ts';

export interface Mark { stars: number; hint: boolean; wrong: number }
/** Par is the number of readings a careful search needs. */
export function starsFor(readings: number, par: number, hint: boolean, wrong: number): number {
  // A lucky guess is not a finding: three stars need the readings a careful search needs.
  if (!hint && !wrong && readings <= par + 1 && (readings > 0 || !par)) return 3;
  return wrong <= 1 && readings <= par + 4 ? 2 : 1;
}

export const marks = () => recall<Record<string, Mark>>('marks', {});
export const solvedBoards = () => recall<Record<string, number>>('solved', {});
export const lessonsDone = () => recall<Record<string, boolean>>('lessons', {});
export const days = () => recall<string[]>('days', []);
export const today = (now = new Date()) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

export function practised() {
  const list = days(), now = today();
  if (!list.includes(now)) remember('days', [...list, now]);
}
export function finishLesson(id: string) {
  remember('lessons', { ...lessonsDone(), [id]: true });
  practised();
}
/** Keeps the best result for each board. */
export function record(board: string, readings: number, mark: Mark) {
  const solved = solvedBoards(), all = marks();
  remember('solved', { ...solved, [board]: Math.min(solved[board] ?? Infinity, readings) });
  if (mark.stars >= (all[board]?.stars ?? 0)) remember('marks', { ...all, [board]: mark });
  practised();
}

/** A lesson, and three of its boards where it has that many. */
export const stamped = (l: Lesson, done = lessonsDone(), solved = solvedBoards()) =>
  Boolean(done[l.id]) && l.then.filter((id) => id in solved).length >= Math.min(3, l.then.length);

export const starTotal = () => Object.values(marks()).reduce((n, m) => n + m.stars, 0);
const RANKS: [number, string][] = [[0, 'New here'], [6, 'Apprentice'], [24, 'Technician'], [54, 'Fault finder'], [90, 'Senior fault finder']];
export function rank(stars = starTotal()) {
  const at = RANKS.filter(([need]) => stars >= need).length - 1, next = RANKS[at + 1];
  return { name: RANKS[at][1], stars, next: next && { name: next[1], need: next[0] - stars } };
}
export const nextLesson = (done = lessonsDone()) => LESSONS.find((l) => !done[l.id]);
