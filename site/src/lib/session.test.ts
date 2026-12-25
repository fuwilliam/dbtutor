import { describe, expect, it } from 'vitest'; import { answer, gotIt, needsWork, type Answer } from './progress'; import type { Question } from './quiz'; import { SESSION, session } from './session';
const play = (...a: [boolean, string][]) => a.reduce<Answer | undefined>((s, [ok, day]) => answer(s, ok, day), undefined)!;
describe('answers', () => {
  it('counts a first right answer', () => { expect(gotIt(play([true, 'd1']))).toBe(true); expect(needsWork(play([true, 'd1']))).toBe(false); });
  it('does not count a retry on the day it was missed', () => { expect(gotIt(play([false, 'd1'], [true, 'd1'], [true, 'd1']))).toBe(false); expect(gotIt(play([false, 'd1'], [true, 'd2']))).toBe(true); });
  it('brings a missed question back until it is right on two days', () => { expect(needsWork(play([false, 'd1'], [true, 'd2'], [true, 'd2']))).toBe(true); expect(needsWork(play([false, 'd1'], [true, 'd2'], [true, 'd3']))).toBe(false); });
  it('never takes credit back', () => { expect(gotIt(play([true, 'd1'], [false, 'd2']))).toBe(true); });
  it('reads older saves', () => { expect(gotIt({ right: 1, wrong: 1, last: false })).toBe(true); expect(needsWork({ right: 1, wrong: 0, last: true })).toBe(false); expect(gotIt(answer({ right: 1, wrong: 0, last: true }, false, 'd1'))).toBe(true); });
});
describe('session', () => {
  const bank = Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, topic: 1 }) as Question), missed = Object.fromEntries(bank.slice(0, 20).map((q) => [q.id, play([false, 'd1'])]));
  it('mixes missed and new questions', () => { const s = session(bank, missed, 'd2', 'x'); expect(s.length).toBe(SESSION); expect(new Set(s).size).toBe(SESSION); expect(s.filter((q) => missed[q.id]).length).toBe(8); });
  it('leaves out what was missed today while there are new ones', () => { expect(session(bank, missed, 'd1', 'x').some((q) => missed[q.id])).toBe(false); });
  it('works with a small set', () => { expect(session(bank.slice(0, 3), {}, 'd1', 'x').length).toBe(3); });
});
