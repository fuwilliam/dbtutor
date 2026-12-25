import { signal } from '@preact/signals';
export interface Progress { done: string[]; answers: Record<string, { right: number; wrong: number; last: boolean }>; exams: { at: number; score: number; total: number; topics: Record<string, [number, number]> }[] }
const KEY = 'dbtutor.progress.v1', empty = (): Progress => ({ done: [], answers: {}, exams: [] });
function load(): Progress { try { const p = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { done: Array.isArray(p.done) ? p.done : [], answers: p.answers && typeof p.answers === 'object' ? p.answers : {}, exams: Array.isArray(p.exams) ? p.exams : [] }; } catch { return empty(); } }
export const progress = signal<Progress>(typeof localStorage === 'undefined' ? empty() : load());
export function update(change: (p: Progress) => Progress) { progress.value = change(progress.value); try { localStorage.setItem(KEY, JSON.stringify(progress.value)); } catch { /* storage is full or blocked; progress lasts for this visit */ } }
export const markDone = (id: string) => update((p) => (p.done.includes(id) ? p : { ...p, done: [...p.done, id] }));
export const record = (id: string, ok: boolean) => update((p) => { const a = p.answers[id] ?? { right: 0, wrong: 0, last: false }; return { ...p, answers: { ...p.answers, [id]: { right: a.right + +ok, wrong: a.wrong + +!ok, last: ok } } }; });
