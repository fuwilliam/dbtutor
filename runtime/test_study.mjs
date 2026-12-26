// node runtime/test_study.mjs: every question and exercise belongs to a study section, and the commands in the notes print what they should.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { nodeRuntime } from './node.mjs';
const YAML = createRequire(new URL('../site/package.json', import.meta.url))('yaml'), read = (d) => { const dir = new URL(`../content/${d}/`, import.meta.url); return fs.readdirSync(dir).filter((f) => f.endsWith('.yml')).sort().map((f) => [f, YAML.parse(fs.readFileSync(new URL(f, dir), 'utf8'))]); };
const sections = read('study').flatMap(([, l]) => l), questions = read('questions').flatMap(([, l]) => l.map((q) => q.id)), exercises = read('exercises').map(([f]) => f.replace(/^\d+-|\.yml$/g, '')), bad = [];
if (new Set(sections.map((s) => s.id)).size !== sections.length) bad.push('two sections share an id');
const linked = sections.flatMap((s) => s.questions), used = sections.flatMap((s) => s.exercises);
for (const q of questions) if (linked.filter((x) => x === q).length !== 1) bad.push(`question ${q} is in ${linked.filter((x) => x === q).length} sections`);
for (const q of linked) if (!questions.includes(q)) bad.push(`no question ${q}`);
for (const q of read('exam').flatMap(([f, l]) => l.map((q) => ({ ...q, file: f })))) { if (linked.includes(q.id)) bad.push(`exam question ${q.id} is also in practice`); if (!read('study').some(([f, l]) => f === q.file && l.some((s) => s.id === q.section))) bad.push(`exam question ${q.id}: no section ${q.section} in ${q.file}`); }
for (const e of exercises) if (!used.includes(e)) bad.push(`exercise ${e} is in no section`);
for (const e of used) if (!exercises.includes(e)) bad.push(`no exercise ${e}`);
for (const s of sections) { for (const k of ['title', 'text', 'docs']) if (!s[k]) bad.push(`${s.id}: missing ${k}`); for (const r of s.table?.rows ?? []) if (r.length !== s.table.head.length || r.some((c) => typeof c !== 'string')) bad.push(`${s.id}: bad table row ${JSON.stringify(r)}`); }
let out = '', n = 0; const call = await nodeRuntime((s) => (out += s));
for (const s of sections.filter((s) => s.try)) {
  call('reset', s.try.files ?? {}, s.try.setup ?? [], s.try.files_after ?? {});
  for (const r of s.try.run) { n++; out = ''; call('run', r.cmd); const text = out.replace(/\x1b\[[0-9;]*m/g, ''), m = r.out.match(/^\(\?(\w+)\)/); if (!new RegExp(r.out.replace(/^\(\?\w+\)/, ''), m?.[1] ?? '').test(text)) bad.push(`${s.id}: \`${r.cmd}\` did not match /${r.out}/\n${text.split('\n').slice(-12).join('\n')}`); }
}
console.log(`${sections.length} sections, ${n} commands run on dbt, ${bad.length} problems${bad.length ? '\n' + bad.join('\n') : ''}`); process.exit(bad.length ? 1 : 0);
