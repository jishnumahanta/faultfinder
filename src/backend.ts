/** Everything that talks to the Amplify backend. Loaded only when a page needs it, so practice works without it. */
import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Fault } from '../engine/faults.ts';
import type { Probe } from './analysis.ts';
import type { Answer } from './game.ts';

export interface Step {
  seq: number; kind: 'reading' | 'answer'; mode: string | null; red: string | null; black: string | null; value: number | null;
  part: string | null; fault_kind: string | null; correct: boolean | null; at: string;
}
export interface Attempt { id: string; student: string; started_at: string; finished_at: string | null; steps: Step[] }
export interface BoardRow { id: string; code: string; circuit_id: string; title: string; complaint: string; fault: Fault; accepted: string[]; lit: string[]; is_open: boolean; created_at: string }
export interface NewBoard { circuit_id: string; title: string; complaint: string; fault: Fault; accepted: string[]; readings: Record<string, number | null>; traces: Record<string, number[]>; lit: string[] }
export interface OpenBoard { circuit_id: string; title: string; complaint: string; lit: string[]; is_open: boolean }

const MESSAGES: Record<string, string> = {
  no_such_board: 'No board has this code. Check it with your teacher.',
  board_closed: 'Your teacher has closed this board.',
  board_full: 'This board already has as many students as it can take.',
  too_fast: 'Many students are joining at once. Wait a minute, then try again.',
  no_room: 'Fault Finder has no room for more boards or students right now. Practice still works.',
  bad_name: 'Write a name of up to 40 letters.',
  too_many_steps: 'You have used all 150 steps on this board.',
  already_solved: 'This board is already solved.',
  too_many_boards: 'You have 50 boards, which is the most one account can keep. Delete one first.',
  no_such_attempt: 'Your teacher has removed this attempt. Write your name to start again.',
  INVALID_EMAIL_OR_PASSWORD: 'The email or password is wrong.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'This email already has an account. Sign in instead.',
  PASSWORD_TOO_SHORT: 'Use a password of at least 8 characters.',
  INVALID_TOKEN: 'This link has expired or was already used. Ask for a new one.',
  INVALID_EMAIL: 'This email address does not look right.',
};
/** Postgres codes that start with 22 or 23 mean the data broke a rule. A paused or busy backend has other codes. */
const REFUSED = 'The server did not accept that. Check what you typed, then try again.';
const OFFLINE = 'Shared boards cannot be reached right now. Check your connection and try again. The practice boards still work.';

interface Failure { message?: string; code?: string }
/** Error text made for people. The raw one goes to the console. */
function explain(error: Failure): Error {
  console.error(error);
  const code = [error.message, error.code].find((c) => c && c in MESSAGES);
  return Object.assign(new Error(code ? MESSAGES[code] : /^2[23]/.test(error.code ?? '') ? REFUSED : OFFLINE), { code });
}
async function ask<T>(call: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  let result;
  try { result = await call; } catch (e) { throw explain(e as Failure); }
  if (result.error) throw explain(result.error as Failure);
  return result.data as T;
}

let made: ReturnType<typeof createClient<any>> | undefined;
function client() {
  const url = import.meta.env.AMPLIFY_BACKEND_URL;
  if (!url) throw new Error(OFFLINE);
  return (made ??= createClient<any>(url, import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY));
}

export const openBoard = async (code: string) => ask<OpenBoard | null>(client().rpc('open_board', { p_code: code }));
export const startAttempt = async (code: string, student: string) => ask<string>(client().rpc('start_attempt', { p_code: code, p_student: student }));
export const takeReading = async (attempt: string, { mode, red, black }: Probe) =>
  ask<{ value: number | null; trace: number[] | null }>(client().rpc('take_reading', { p_attempt: attempt, p_mode: mode, p_red: red, p_black: black }));
export const submitAnswer = async (attempt: string, { part, kind }: Answer) =>
  ask<boolean>(client().rpc('submit_answer', { p_attempt: attempt, p_part: part, p_kind: kind }));

export async function teacher(): Promise<{ email: string } | null> {
  const data = await ask<{ session: { user: { email: string } } | null }>(client().auth.getSession());
  return data.session?.user ?? null;
}
export const signUp = async (email: string, password: string) => { await ask(client().auth.signUp.email({ email, password, name: email.split('@')[0] })); };
export const signIn = async (email: string, password: string) => { await ask(client().auth.signIn.email({ email, password })); };
export const askForReset = async (email: string) => { await ask(client().auth.requestPasswordReset({ email, redirectTo: location.origin + location.pathname })); };
export const resetPassword = async (token: string, newPassword: string) => { await ask(client().auth.resetPassword({ token, newPassword })); };
export async function signOut() {
  const { error } = await client().auth.signOut();
  if (error) throw explain(error as Failure);
}

const COLUMNS = 'id, code, circuit_id, title, complaint, fault, accepted, lit, is_open, created_at';
export const myBoards = async () =>
  ask<(BoardRow & { attempts: { finished_at: string | null }[] })[]>(client().from('boards').select(`${COLUMNS}, attempts(finished_at)`).order('created_at', { ascending: false }));
export const plant = async (board: NewBoard) => ask<BoardRow>(client().from('boards').insert(board).select(COLUMNS).single());
export const oneBoard = async (id: string) => ask<BoardRow | null>(client().from('boards').select(COLUMNS).eq('id', id).maybeSingle());
export const attemptsOn = async (board: string) =>
  ask<Attempt[]>(client().from('attempts').select('id, student, started_at, finished_at, steps(*)').eq('board_id', board)
    .order('started_at').order('seq', { referencedTable: 'steps' }));
export const setOpen = async (id: string, is_open: boolean) => { await ask(client().from('boards').update({ is_open }).eq('id', id)); };
export const removeBoard = async (id: string) => { await ask(client().from('boards').delete().eq('id', id)); };
export const removeAttempts = async (board: string) => { await ask(client().from('attempts').delete().eq('board_id', board)); };
export const removeAttempt = async (id: string) => { await ask(client().from('attempts').delete().eq('id', id)); };
