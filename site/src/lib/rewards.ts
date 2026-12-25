// Levels, medals and trophies. Everything is worked out from saved progress, so nothing extra is stored and nothing is ever lost.
import { gotIt, type Progress } from './progress'; import { EXAM, TOPICS, type Topic } from './quiz';
export interface Counts { exercises: Record<string, Topic>; questions: Record<string, Topic> } // id -> topic
export type Medal = 'bronze' | 'silver' | 'gold';
export interface Award { id: string; name: string; how: string; image: string; have: number; need: number }
export interface TopicMedal { topic: Topic; name: string; medal?: Medal; next?: string; exercises: [number, number]; questions: [number, number] }
export const POINTS = { exercise: 20, question: 5, exam: 50, pass: 100 };
/** Share of a topic's questions to answer correctly for gold. */
export const GOLD = 0.8;
/** Lowest score that counts as sitting a mock exam, so handing in a blank one earns nothing. */
export const SAT = 0.3;
const startOf = (level: number) => 25 * level * (level - 1), TOP = 8;

export function rewards(p: Progress, c: Counts) {
  const solved = Object.keys(c.exercises).filter((id) => p.done.includes(id) && !p.helped?.includes(id)), right = Object.keys(c.questions).filter((id) => gotIt(p.answers[id]));
  const sat = p.exams.some((e) => e.score / e.total >= SAT), passed = p.exams.some((e) => e.score / e.total >= EXAM.pass), all = Object.keys(c.exercises).length;
  const points = solved.length * POINTS.exercise + right.length * POINTS.question + (sat ? POINTS.exam : 0) + (passed ? POINTS.pass : 0);
  let level = 1; while (level < TOP && points >= startOf(level + 1)) level++;
  const medals: TopicMedal[] = (Object.keys(TOPICS).map(Number) as Topic[]).map((topic) => {
    const of = (m: Record<string, Topic>) => Object.values(m).filter((t) => t === topic).length;
    const ex: [number, number] = [solved.filter((id) => c.exercises[id] === topic).length, of(c.exercises)], qs: [number, number] = [right.filter((id) => c.questions[id] === topic).length, of(c.questions)];
    const need = Math.ceil(qs[1] * GOLD), medal: Medal | undefined = !ex[0] ? undefined : ex[0] < ex[1] ? 'bronze' : qs[0] < need ? 'silver' : 'gold';
    const next = !medal ? 'Bronze: solve one exercise' : medal === 'bronze' ? `Silver: solve all ${ex[1]} exercises` : medal === 'silver' ? `Gold: get ${need} questions right` : undefined;
    return { topic, name: TOPICS[topic], medal, next, exercises: ex, questions: qs };
  });
  const trophies: Award[] = [
    { id: 'first', name: 'First exercise', how: 'Solve an exercise', image: 'tools', have: Math.min(1, solved.length), need: 1 },
    { id: 'hundred', name: '100 questions', how: 'Get 100 different questions right', image: 'books', have: Math.min(100, right.length), need: 100 },
    { id: 'exam', name: 'First mock exam', how: `Finish a mock exam with ${SAT * 100}% or more`, image: 'notepad', have: +sat, need: 1 },
    { id: 'pass', name: 'Exam passed', how: `Score ${EXAM.pass * 100}% or more in a mock exam`, image: 'cap', have: +passed, need: 1 },
    { id: 'all', name: 'All exercises', how: `Solve all ${all} exercises`, image: 'trophy', have: solved.length, need: all },
  ];
  return { points, level, from: startOf(level), to: level < TOP ? startOf(level + 1) : undefined, medals, trophies, solved: solved.length, right: right.length };
}
export type Rewards = ReturnType<typeof rewards>;

/** What `now` has that `before` didn't, for the message shown when something is earned. */
export function earned(before: Rewards, now: Rewards): { title: string; text: string; image?: string }[] {
  return [
    ...now.trophies.filter((t, i) => t.have >= t.need && before.trophies[i].have < before.trophies[i].need).map((t) => ({ title: t.name, text: 'Trophy earned', image: t.image })),
    ...now.medals.filter((m, i) => m.medal && m.medal !== before.medals[i].medal).map((m) => ({ title: m.name, text: `${m.medal![0].toUpperCase()}${m.medal!.slice(1)} medal earned`, image: m.medal })),
    ...(now.level > before.level ? [{ title: `Level ${now.level}`, text: `${now.points} points` }] : []),
  ];
}
