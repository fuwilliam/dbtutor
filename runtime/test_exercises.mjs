// node runtime/test_exercises.mjs [shard/total] [id-filter]: every exercise must fail as given and pass once solved.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { nodeRuntime } from './node.mjs';
const YAML = createRequire(new URL('../site/package.json', import.meta.url))('yaml');
const dir = new URL('../content/exercises/', import.meta.url);
const [shard, total] = (process.argv[2] ?? '1/1').split('/').map(Number), filter = process.argv[3] ?? '';
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yml') && f.includes(filter)).sort().filter((_, i) => i % total === shard - 1);
let out = ''; const call = await nodeRuntime((s) => (out += s)); let bad = 0;
for (const f of files) {
  const e = YAML.parse(fs.readFileSync(new URL(f, dir), 'utf8')), t = Date.now(), problems = [];
  const reset = () => call('reset', e.files ?? {}, e.setup ?? [], e.after_setup ?? {});
  reset();
  if (call('check', e.checks).every((c) => c.ok)) problems.push('already passes before any work');
  reset(); out = '';
  call('write', e.solution.files ?? {});
  for (const c of e.solution.commands ?? []) call('run', c);
  call('write', e.solution.then ?? {});
  for (const c of call('check', e.checks)) if (!c.ok) problems.push(`solution fails "${c.label}": ${c.detail}`);
  if (problems.length) { bad++; console.log(`FAIL ${f}\n  ${problems.join('\n  ')}\n  --- output\n${out.replace(/\x1b\[[0-9;]*m/g, '').split('\n').slice(-14).join('\n')}`); }
  else console.log(`ok   ${f} (${Date.now() - t}ms)`);
}
process.exit(bad ? 1 : 0);
