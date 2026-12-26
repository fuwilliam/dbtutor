export type Topic = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export interface Question {
  id: string; topic: Topic; type: 'mc' | 'domc' | 'fill' | 'match' | 'hotspot' | 'build'; q: string; why: string; docs: string;
  /** Exam questions only: the study section to read after a miss. */
  section?: string;
  a?: string | string[]; x?: string[]; accept?: string[]; pairs?: [string, string][]; code?: string; line?: number; steps?: string[]; extra?: string[];
  try?: { files?: Record<string, string>; setup?: string[]; files_after?: Record<string, string>; run: { cmd: string; out: string }[] };
}
/** mc: chosen text. fill: typed text. match: right-hand picks. hotspot: 1-based line. build: ordered steps. domc: yes/no per option shown. */
export type Value = string | number | string[] | boolean[] | undefined;
export const TOPICS: Record<Topic, string> = { 1: 'Developing models', 2: 'Model governance', 3: 'Debugging', 4: 'Pipelines', 5: 'Tests', 6: 'External dependencies', 7: 'State' };
export const EXAM = { questions: 65, minutes: 120, pass: 0.65 };

export function rng(seed: string) { let h = 1779033703; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 3432918353); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle<T>(list: readonly T[], r: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const right = (q: Question) => [q.a ?? []].flat();
export function options(q: Question, seed: string): string[] {
  const r = rng(seed + q.id);
  if (q.type === 'match') return shuffle(q.pairs!.map((p) => p[1]), r);
  if (q.type === 'build') return shuffle([...q.steps!, ...q.extra!], r);
  return shuffle([...right(q), ...(q.x ?? [])], r);
}
const norm = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s*([(),=])\s*/g, '$1').toLowerCase();
/** DOMC ends at the first mistake, or once the correct option has been accepted. */
export function domcState(q: Question, opts: string[], said: boolean[] = []): 'open' | 'right' | 'wrong' {
  for (let i = 0; i < said.length; i++) { const ok = right(q).includes(opts[i]); if (said[i] !== ok) return 'wrong'; if (ok) return 'right'; }
  return 'open';
}
export function answered(q: Question, v: Value, seed: string): boolean {
  if (v === undefined || v === '') return false;
  if (q.type === 'domc') return domcState(q, options(q, seed), v as boolean[]) !== 'open';
  if (q.type === 'match') return (v as string[]).filter(Boolean).length === q.pairs!.length;
  if (q.type === 'build') return (v as string[]).length > 0;
  return true;
}
export function grade(q: Question, v: Value, seed: string): boolean {
  if (!answered(q, v, seed)) return false;
  switch (q.type) {
    case 'mc': return right(q).includes(v as string);
    case 'domc': return domcState(q, options(q, seed), v as boolean[]) === 'right';
    case 'fill': return q.accept!.some((a) => norm(a) === norm(v as string));
    case 'match': return q.pairs!.every((p, i) => (v as string[])[i] === p[1]);
    case 'hotspot': return v === q.line;
    case 'build': return JSON.stringify(v) === JSON.stringify(q.steps);
  }
}
/** Every topic is represented in proportion to the bank. dbt Labs doesn't publish real weightings. */
export function drawExam(bank: Question[], seed: string, size = EXAM.questions): Question[] {
  const r = rng(seed), n = Math.min(size, bank.length), topics = [...new Set(bank.map((q) => q.topic))];
  const pools = topics.map((t) => shuffle(bank.filter((q) => q.topic === t), r));
  const take = pools.map((p) => Math.floor((p.length / bank.length) * n));
  const rest = pools.map((p, i) => [i, (p.length / bank.length) * n - take[i]] as const).sort((a, b) => b[1] - a[1]);
  for (let k = 0, left = n - take.reduce((a, b) => a + b, 0); k < left; k++) take[rest[k][0]]++;
  return shuffle(pools.flatMap((p, i) => p.slice(0, take[i])), r);
}
