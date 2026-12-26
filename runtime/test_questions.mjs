// node runtime/test_questions.mjs [shard/total]: validates every practice and exam question and runs its "test it yourself" commands on real dbt.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { nodeRuntime } from './node.mjs';
const YAML = createRequire(new URL('../site/package.json', import.meta.url))('yaml');
const dirs = ['questions', 'exam'].map((d) => new URL(`../content/${d}/`, import.meta.url)), [shard, total] = (process.argv[2] ?? '1/1').split('/').map(Number);
const all = dirs.flatMap((dir) => fs.readdirSync(dir).sort().flatMap((f) => YAML.parse(fs.readFileSync(new URL(f, dir), 'utf8'))));
const bad = [], need = { mc: ['a', 'x'], domc: ['a', 'x'], fill: ['accept'], match: ['pairs'], hotspot: ['code', 'line'], build: ['steps', 'extra'] };
if (new Set(all.map((q) => q.id)).size !== all.length) bad.push('duplicate ids');
for (const q of all) {
  for (const k of ['q', 'why', 'docs', ...(need[q.type] ?? ['valid type'])]) if (q[k] == null) bad.push(`${q.id}: missing ${k}`);
  for (const t of [q.a, q.x, q.steps, q.extra, q.pairs?.flat(), q.accept].flat()) if (t != null && typeof t !== 'string') bad.push(`${q.id}: not text: ${JSON.stringify(t)}`);
  if (q.type === 'mc' && q.x?.length !== 3) bad.push(`${q.id}: needs 3 wrong options`);
  if (q.type === 'hotspot' && !(q.line <= q.code.split('\n').length)) bad.push(`${q.id}: line out of range`);
}
let out = ''; const call = await nodeRuntime((s) => (out += s)); let n = 0;
for (const q of all.filter((q) => q.try).filter((_, i) => i % total === shard - 1)) {
  call('reset', q.try.files ?? {}, q.try.setup ?? [], q.try.files_after ?? {}); n++;
  for (const r of q.try.run) {
    out = ''; call('run', r.cmd); const text = out.replace(/\x1b\[[0-9;]*m/g, '');
    const m = r.out.match(/^\(\?(\w+)\)/); // Python-style inline flags
    if (!new RegExp(r.out.replace(/^\(\?\w+\)/, ''), m?.[1] ?? '').test(text)) bad.push(`${q.id}: \`${r.cmd}\` did not match /${r.out}/\n${text.split('\n').slice(-12).join('\n')}`);
  }
}
console.log(`${all.length} questions, ${n} verified on dbt in this shard, ${bad.length} problems${bad.length ? '\n' + bad.join('\n') : ''}`);
if (shard === 1) console.log(JSON.stringify(Object.groupBy ? Object.fromEntries(Object.entries(Object.groupBy(all, (q) => q.type)).map(([k, v]) => [k, v.length])) : {}));
process.exit(bad.length ? 1 : 0);
