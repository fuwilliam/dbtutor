import { domcState, grade, options, type Question, type Value } from './quiz';
/** Partial credit, 0 to 1, shown in practice. The mock exam uses grade(), because the real exam is all or nothing. */
export function credit(q: Question, v: Value, seed: string): number {
  if (grade(q, v, seed)) return 1;
  if (v === undefined || v === '') return 0;
  if (q.type === 'match') return q.pairs!.filter((p, i) => (v as string[])[i] === p[1]).length / q.pairs!.length;
  if (q.type === 'build') {
    // Longest run of steps in the right relative order, minus any step that doesn't belong.
    const at = (v as string[]).map((s) => q.steps!.indexOf(s)), best: number[] = [];
    at.forEach((x, i) => { best[i] = x < 0 ? 0 : 1 + Math.max(0, ...at.slice(0, i).map((y, j) => (y >= 0 && y < x ? best[j] : 0))); });
    return Math.max(0, Math.min(0.9, (Math.max(0, ...best) - at.filter((x) => x < 0).length) / q.steps!.length));
  }
  // Half credit at most for the wrong options that were correctly rejected first.
  if (q.type === 'domc') { const said = v as boolean[]; return domcState(q, options(q, seed), said) === 'wrong' ? (0.5 * (said.length - 1)) / (q.x!.length + 1) : 0; }
  if (q.type === 'hotspot') return Math.abs((v as number) - q.line!) === 1 ? 0.25 : 0;
  return 0;
}
