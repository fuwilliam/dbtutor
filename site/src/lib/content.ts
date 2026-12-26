// Build-time only: import from .astro files.
import YAML from 'yaml'; import type { Question, Topic } from './quiz'; import type { CheckSpec, Files } from './runtime';
export interface Section { id: string; topic: Topic; title: string; text: string; lang?: string; code?: string; table?: { head: string[]; rows: string[][] }; trap?: string; docs: string; exercises: string[]; questions: string[] }
/** What a link to a study section needs. */
export interface SectionLink { id: string; topic: Topic; title: string; questions: string[] }
export interface Exercise { id: string; title: string; topic: Topic; brief: string; learn: { text: string; code: string }; open: string; files: Files; setup?: string[]; after_setup?: Files; try: string[]; checks: CheckSpec[]; hints: string[]; takeaway: string; docs: string; solution: { files?: Files; commands?: string[]; then?: Files } }
const parse = (m: Record<string, unknown>) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([p, s]) => ({ id: p.split('/').pop()!.replace('.yml', ''), data: YAML.parse(s as string) }));
export const exercises: Exercise[] = parse(import.meta.glob('../../../content/exercises/*.yml', { query: '?raw', import: 'default', eager: true })).map(({ id, data }) => ({ ...data, id: id.replace(/^\d+-/, '') }));
export const questions: Question[] = parse(import.meta.glob('../../../content/questions/*.yml', { query: '?raw', import: 'default', eager: true })).flatMap(({ id, data }) => data.map((q: Question) => ({ ...q, topic: +id[0] as Topic })));
/** Only used in the mock exam, never in practice. */
export const examQuestions: Question[] = parse(import.meta.glob('../../../content/exam/*.yml', { query: '?raw', import: 'default', eager: true })).flatMap(({ id, data }) => data.map((q: Question) => ({ ...q, topic: +id[0] as Topic })));
export const study: Section[] = parse(import.meta.glob('../../../content/study/*.yml', { query: '?raw', import: 'default', eager: true })).flatMap(({ id, data }) => data.map((s: Section) => ({ ...s, topic: +id[0] as Topic })));
export const sectionLinks: SectionLink[] = study.map(({ id, topic, title, questions }) => ({ id, topic, title, questions }));
export const counts = { exercises: Object.fromEntries(exercises.map((e) => [e.id, e.topic])), questions: Object.fromEntries(questions.map((q) => [q.id, q.topic])) };
