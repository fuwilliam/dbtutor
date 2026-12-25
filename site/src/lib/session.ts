// A short practice session: missed questions that are due again, then new ones, then the ones not seen for longest.
import { needsWork, type Answer } from './progress'; import { rng, shuffle, type Question } from './quiz';
export const SESSION = 12, REVIEW = 8;
export function session(bank: Question[], answers: Record<string, Answer>, day: string, seed: string): Question[] {
  const r = rng(seed), mixed = shuffle(bank, r), seen = (q: Question) => answers[q.id];
  const due = mixed.filter((q) => needsWork(seen(q)) && seen(q).day !== day).slice(0, REVIEW), fresh = mixed.filter((q) => !seen(q));
  const rest = mixed.filter((q) => seen(q) && !due.includes(q)).sort((a, b) => (seen(a).day ?? '').localeCompare(seen(b).day ?? ''));
  return shuffle([...due, ...fresh, ...rest].slice(0, SESSION), r);
}
