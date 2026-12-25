import { describe, expect, it } from 'vitest'; import fs from 'node:fs'; import YAML from 'yaml';
import { EXAM, answered, domcState, drawExam, grade, options, type Question } from './quiz';
const dir = new URL('../../../content/questions/', import.meta.url);
const bank: Question[] = fs.readdirSync(dir).sort().flatMap((f) => YAML.parse(fs.readFileSync(new URL(f, dir), 'utf8')).map((q: object) => ({ ...q, topic: +f[0] })));
const solve = (q: Question, s: string) => ({ mc: () => q.a as string, fill: () => q.accept![0], match: () => q.pairs!.map((p) => p[1]), hotspot: () => q.line!, build: () => q.steps!, domc: () => { const o = options(q, s), i = o.findIndex((x) => [q.a].flat().includes(x)); return o.slice(0, i + 1).map((_, k) => k === i); } })[q.type]();
import { credit } from './partial';
describe('partial credit', () => {
  const by = (t: string) => bank.filter((q) => q.type === t);
  it('is 1 for a right answer, 0 for none, and in between only when wrong', () => { for (const q of bank) { expect(credit(q, solve(q, 's'), 's'), q.id).toBe(1); expect(credit(q, undefined, 's')).toBe(0); } });
  it('rewards each correct match', () => { for (const q of by('match')) { const v = q.pairs!.map((p) => p[1]); [v[0], v[1]] = [v[1], v[0]]; expect(credit(q, v, 's')).toBeCloseTo((v.length - 2) / v.length); } });
  it('rewards steps in the right order and never pays full for a flawed sequence', () => { for (const q of by('build')) { const all = [...q.steps!, ...q.extra!]; expect(credit(q, all, 's')).toBeLessThan(1); expect(credit(q, q.steps!.slice(0, 2), 's')).toBeCloseTo(2 / q.steps!.length); expect(credit(q, [...q.steps!].reverse(), 's')).toBeLessThan(0.5); } });
});
describe('question bank', () => {
  it('grades the key as right and a changed answer as wrong, for every question', () => {
    for (const q of bank) {
      expect(grade(q, solve(q, 's'), 's'), q.id).toBe(true);
      const wrong = { mc: q.x?.[0], fill: 'nope', match: [...(q.pairs ?? [])].reverse().map((p) => p[1]), hotspot: q.line === 1 ? 2 : 1, build: [...(q.steps ?? [])].reverse(), domc: [!solve(q, 's')[0 as never]] }[q.type];
      expect(grade(q, wrong, 's'), q.id).toBe(false); expect(grade(q, undefined, 's')).toBe(false);
    }
  });
  it('has no duplicate options', () => { for (const q of bank) if (q.type !== 'hotspot' && q.type !== 'fill') expect(new Set(options(q, 's')).size, q.id).toBe(options(q, 's').length); });
  it('accepts harmless formatting in fill-ins', () => { const q = bank.find((q) => q.id === 'g06')!; expect(grade(q, " ref( 'dim_users',v = 2 ) ", 's')).toBe(true); expect(grade(q, "ref('dim_users', v=1)", 's')).toBe(false); });
  it('ends DOMC at the first mistake', () => { const q = bank.find((q) => q.type === 'domc')!, o = options(q, 's'); expect(domcState(q, o, [])).toBe('open'); expect(answered(q, [], 's')).toBe(false); });
  it('draws full, unique, repeatable exams that cover every topic', () => { for (let i = 0; i < 50; i++) { const e = drawExam(bank, 'x' + i); expect(e.length).toBe(EXAM.questions); expect(new Set(e.map((q) => q.id)).size).toBe(EXAM.questions); expect(new Set(e.map((q) => q.topic)).size).toBe(7); expect(drawExam(bank, 'x' + i)).toEqual(e); } });
});
