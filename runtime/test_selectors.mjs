// node runtime/test_selectors.mjs: the home page's graph must select the same nodes as real `dbt ls` on project/.
import { spawnSync } from 'node:child_process'; import { nodeRuntime } from './node.mjs';
if (!process.features.typescript) process.exit(spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', ...process.argv.slice(1)], { stdio: 'inherit' }).status ?? 1);
const { select } = await import('../site/src/lib/select.ts'), { dag } = await import('../site/src/lib/dag.ts');
const names = dag.nodes.map((n) => n.name), models = dag.nodes.filter((n) => n.type === 'model').map((n) => n.name);
const cases = ['+fct_orders', 'fct_orders+', '1+fct_orders', '+daily_revenue,+dim_customers', '@stg_orders', ...models.flatMap((m) => [m, `+${m}`, `${m}+1`, `@${m}`]),
  'source:shop', 'source:shop.orders+', 'stg_*', 'path:models/marts', 'staging', 'config.materialized:view', 'config.materialized:ephemeral+', 'stg_orders stg_customers', '+dim_customers --exclude stg_*', 'resource_type:source'];
let out = '', bad = 0; const call = await nodeRuntime((s) => (out += s)); call('reset', {}, [], {});
for (const text of cases) {
  out = ''; const [sel, not] = text.split(' --exclude ');
  call('run', `dbt --quiet ls --output name --resource-type model --resource-type source --select ${sel}${not ? ` --exclude ${not}` : ''}`);
  const lines = out.replace(/\x1b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim().replace(/^source:/, '').replace(/^roastery\./, ''));
  const real = names.filter((n) => lines.includes(n)).sort().join(' '), mine = [...select(dag, text)].sort().join(' ');
  if (real !== mine || !real) { bad++; console.log(`FAIL ${text}\n  dbt:  ${real || out}\n  page: ${mine}`); }
}
console.log(`${cases.length - bad} of ${cases.length} selectors match dbt`);
process.exit(bad ? 1 : 0);
