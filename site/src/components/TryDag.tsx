import { useState } from 'preact/hooks'; import { dag } from '../lib/dag'; import { select } from '../lib/select'; import './trydag.css';
const W = 184, H = 44, STEP = 254, ROW = 66, TOP = 40, R = 10, VW = 4 * STEP + W, VH = TOP + 3 * ROW + H + 2;
const pos = new Map(dag.nodes.map((n) => [n.name, [n.layer * STEP, TOP + n.row * ROW] as const])), LAYERS = ['Sources', 'Staging', 'Intermediate', 'Marts'], KIND = ['source', 'staging', 'intermediate', 'mart', 'mart'];
const ideas = ['+fct_orders', 'fct_orders+', '1+fct_orders', '+daily_revenue,+dim_customers', '@stg_orders'];
/** Straight out, one turn just before the child, straight in. Lines into the same child share their last stretch. */
function route(a: string, b: string) {
  const [x1, y] = pos.get(a)!, [x2, z] = pos.get(b)!, from = y + H / 2, to = z + H / 2, d = Math.sign(to - from), turn = x2 - (x2 - x1 > STEP ? 20 : 46); // lines that skip a layer turn later, so they never run along another one
  return d ? `M${x1 + W} ${from}H${turn - R}q${R} 0 ${R} ${d * R}V${to - d * R}q0 ${d * R} ${R} ${d * R}H${x2}` : `M${x1 + W} ${from}H${x2}`;
}
export default function TryDag() {
  const [text, setText] = useState('+fct_orders'); let hit = new Set<string>(), error = '';
  try { hit = new Set(text.trim() ? select(dag, text) : []); } catch (e) { error = (e as Error).message; }
  const on = ([a, b]: readonly string[]) => hit.has(a) && hit.has(b), pick = (name: string) => setText(name.includes('.') ? `source:${name}+` : `+${name}`);
  return <section class="trydag" aria-label="Try a dbt selector">
    <label class="td-cmd"><span>dbt ls --select</span><input id="selector" value={text} spellcheck={false} autocapitalize="off" autocomplete="off" onInput={(e) => setText(e.currentTarget.value)} /></label>
    <div class="td-row"><div class="td-ideas">{ideas.map((i) => <button key={i} aria-pressed={i === text} onClick={() => setText(i)}>{i}</button>)}</div>
      <p class={error ? 'warn' : ''} aria-live="polite">{error || `${hit.size} of ${dag.nodes.length} selected`}</p></div>
    <div class="td-graph"><svg viewBox={`-1 0 ${VW + 2} ${VH}`} role="group" aria-label="Project graph">
      {LAYERS.map((l, i) => <text key={l} class="td-layer" x={i * STEP} y="16">{l}</text>)}
      {[...dag.edges].sort((a, b) => +on(a) - +on(b)).map((e) => <path key={e.join()} class={on(e) ? 'on' : ''} d={route(e[0], e[1])} />)}
      {dag.nodes.map((n) => { const [x, y] = pos.get(n.name)!, sel = hit.has(n.name); return <g key={n.name} class={`${KIND[n.layer]} ${sel ? 'on' : ''}`} role="button" tabIndex={0} aria-label={`${n.name}${sel ? ', selected' : ''}`} onClick={() => pick(n.name)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n.name); } }}><rect x={x} y={y} width={W} height={H} rx="4" /><text x={x + 14} y={y + H / 2 + 5}>{n.name}</text></g>; })}
    </svg></div>
  </section>;
}
