import { describe, expect, it } from 'vitest'; import type { Progress } from './progress'; import type { Topic } from './quiz'; import { earned, rewards, type Counts } from './rewards';
const topics = [1, 2, 3, 4, 5, 6, 7] as Topic[], make = (n: number, k: string) => Object.fromEntries(topics.flatMap((t) => Array.from({ length: n }, (_, i) => [`${k}${t}-${i}`, t])));
const c: Counts = { exercises: make(3, 'e'), questions: make(30, 'q') }, none: Progress = { done: [], answers: {}, exams: [] };
const right = (ids: string[], last = true) => Object.fromEntries(ids.map((id) => [id, { right: 1, wrong: +!last, last }])), of = (n: number) => Array.from({ length: n }, (_, i) => `q1-${i}`);
describe('rewards', () => {
  it('starts at level 1 with nothing', () => { const r = rewards(none, c); expect([r.level, r.points]).toEqual([1, 0]); expect(r.medals.every((m) => !m.medal)).toBe(true); expect(r.trophies.every((t) => t.have === 0)).toBe(true); });
  it('goes from bronze to silver to gold', () => {
    const medal = (done: string[], n: number) => rewards({ ...none, done, answers: right(of(n)) }, c).medals[0].medal, all = ['e1-0', 'e1-1', 'e1-2'];
    expect(medal([], 30)).toBeUndefined(); expect(medal(['e1-0'], 30)).toBe('bronze'); expect(medal(all, 23)).toBe('silver'); expect(medal(all, 24)).toBe('gold');
  });
  it('never takes a point back when a question is missed later', () => { expect(rewards({ ...none, answers: right(of(5), false) }, c).points).toBe(25); });
  it('waits with credit until an exercise is solved without the solution', () => { expect(rewards({ ...none, done: ['e1-0'], helped: ['e1-0'] }, c)).toMatchObject({ points: 0, solved: 0 }); });
  it('gives nothing for a blank exam', () => { expect(rewards({ ...none, exams: [{ at: 1, score: 0, total: 65, topics: {} }] }, c).points).toBe(0); });
  it('ignores ids that no longer exist', () => { expect(rewards({ ...none, done: ['gone'], answers: right(['gone']) }, c).points).toBe(0); });
  it('reaches the top level only with everything nearly done', () => {
    const all: Progress = { done: Object.keys(c.exercises), answers: right(Object.keys(c.questions)), exams: [{ at: 1, score: 50, total: 65, topics: {} }] }, r = rewards(all, c);
    expect(r.level).toBe(8); expect(r.to).toBeUndefined(); expect(r.trophies.every((t) => t.have === t.need)).toBe(true);
  });
  it('announces only what is new', () => {
    const a = rewards(none, c), b = rewards({ ...none, done: ['e1-0'] }, c); expect(earned(a, a)).toEqual([]);
    expect(earned(a, b).map((x) => x.text)).toEqual(['Trophy earned', 'Bronze medal earned']); expect(earned(a, rewards({ ...none, answers: right(of(10)) }, c))[0].title).toBe('Level 2');
  });
});
