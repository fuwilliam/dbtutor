import { TOPICS, domcState, grade, options, type Question, type Value } from './quiz';
/** One exam sitting. Enough to show the review again later. */
export interface Attempt { seed: string; ids: string[]; values: Record<string, Value>; flags: string[]; minutes: number }
const list = (l: (string | undefined)[]) => l.map((t, i) => `${i + 1}. ${t || '(empty)'}`).join('; ');
export function said(q: Question, v: Value, seed: string): string {
  if (v === undefined || v === '') return 'not answered';
  if (q.type === 'hotspot') return `line ${v}: ${q.code!.split('\n')[(v as number) - 1]?.trim()}`;
  if (q.type === 'match') return list(q.pairs!.map((p, i) => `${p[0]} = ${(v as string[])[i] || '(empty)'}`));
  if (q.type === 'build') return list(v as string[]);
  if (q.type === 'domc') { const l = v as boolean[], o = options(q, seed); return domcState(q, o, l) === 'open' ? 'not finished' : `${l[l.length - 1] ? 'yes' : 'no'} to "${o[l.length - 1]}"`; }
  return String(v);
}
export function key(q: Question): string {
  if (q.type === 'hotspot') return said(q, q.line, '');
  if (q.type === 'match') return said(q, q.pairs!.map((p) => p[1]), '');
  return q.type === 'build' ? list(q.steps!) : [q.a ?? q.accept ?? []].flat().join(' or ');
}
/** The results as a text file, to keep or to go over with someone. */
export function report(qs: Question[], a: Attempt, at: number): string {
  const ok = (q: Question) => grade(q, a.values[q.id], a.seed), n = qs.filter(ok).length;
  const head = `# dbtutor mock exam, ${new Date(at).toLocaleDateString('en-CA')}\n\n${n} of ${qs.length} correct (${Math.round((n / qs.length) * 100)}%), ${a.minutes} minutes, ${a.flags.length} flagged`;
  return [head, ...qs.map((q, i) => `## ${i + 1}. ${ok(q) ? 'Right' : 'Wrong'}${a.flags.includes(q.id) ? ', flagged' : ''} (${q.id}, ${TOPICS[q.topic]})\n${q.q}\n\n- Your answer: ${said(q, a.values[q.id], a.seed)}${ok(q) ? '' : `\n- Correct: ${key(q)}`}`)].join('\n\n') + '\n';
}
