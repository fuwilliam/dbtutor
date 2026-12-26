import { signal } from '@preact/signals'; import type { Attempt } from './report';
/** day: last answered. streak: separate days in a row it was right. got: right at least once, not counting a retry on the day it was missed. The last three are missing in older saves. */
export interface Answer { right: number; wrong: number; last: boolean; day?: string; streak?: number; got?: boolean }
/** exams.attempt: the answers, missing in older saves. helped: exercises in `done` that were only solved after opening the solution. */
export interface Progress { done: string[]; helped?: string[]; answers: Record<string, Answer>; exams: { at: number; score: number; total: number; topics: Record<string, [number, number]>; attempt?: Attempt }[] }
const KEY = 'dbtutor.progress.v1', empty = (): Progress => ({ done: [], answers: {}, exams: [] });
function load(): Progress { try { const p = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { done: Array.isArray(p.done) ? p.done : [], helped: Array.isArray(p.helped) ? p.helped : [], answers: p.answers && typeof p.answers === 'object' ? p.answers : {}, exams: Array.isArray(p.exams) ? p.exams : [] }; } catch { return empty(); } }
export const progress = signal<Progress>(typeof localStorage === 'undefined' ? empty() : load());
export function update(change: (p: Progress) => Progress) { progress.value = change(progress.value); try { localStorage.setItem(KEY, JSON.stringify(progress.value)); } catch { /* storage is full or blocked; progress lasts for this visit */ } }
export const markDone = (id: string, helped = false) => update((p) => {
  const was = p.helped ?? [], done = p.done.includes(id);
  if (helped) return done ? p : { ...p, done: [...p.done, id], helped: [...was, id] };
  return { ...p, done: done ? p.done : [...p.done, id], helped: was.filter((x) => x !== id) };
});
export const today = () => new Date().toLocaleDateString('en-CA'); // 2026-01-31, in local time
export const gotIt = (a?: Answer) => !!a && (a.got ?? a.right > 0);
/** Missed at some point, and not yet right on two separate days since. */
export const needsWork = (a?: Answer) => !!a && a.wrong > 0 && (a.streak ?? +a.last) < 2;
export function answer(a: Answer | undefined, ok: boolean, day: string): Answer {
  const old = a ?? { right: 0, wrong: 0, last: false }, streak = old.streak ?? +(old.right > 0 && old.last), same = old.day === day, retry = same && streak === 0;
  return { right: old.right + +ok, wrong: old.wrong + +!ok, last: ok, day, streak: !ok ? 0 : same ? streak : streak + 1, got: gotIt(a) || (ok && !retry) };
}
export const record = (id: string, ok: boolean) => update((p) => ({ ...p, answers: { ...p.answers, [id]: answer(p.answers[id], ok, today()) } }));
