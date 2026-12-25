import { useEffect, useRef, useState } from 'preact/hooks'; import { dag } from '../lib/dag'; import { select } from '../lib/select'; import './trydag.css';
const W = 168, H = 34, at = (n: { layer: number; row: number }) => [2 + n.layer * 203, 4 + n.row * 60] as const;
const ideas = ['+fct_orders', 'fct_orders+', '1+fct_orders', '+daily_revenue,+dim_customers', '@stg_orders'];
const pos = new Map(dag.nodes.map((n) => [n.name, at(n)])), LAYER = ['source', 'staging', 'intermediate', 'mart', 'mart'];
export default function TryDag() {
  const [text, setText] = useState('+fct_orders'), [state, setState] = useState<'wait' | 'live' | 'flat'>('wait'), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<{ select: (n: Set<string>) => void; stop: () => void }>(undefined);
  let hit = new Set<string>(), error = '';
  try { hit = new Set(text.trim() ? select(dag, text) : []); } catch (e) { error = (e as Error).message; }
  const now = useRef(hit); now.current = hit;
  useEffect(() => {
    let gone = false;
    import('./scene').then((m) => m.makeScene(canvas.current!, (name) => setText(name.includes('.') ? `source:${name}+` : `+${name}`))).then((s) => { if (gone) return s.stop(); scene.current = s; s.select(now.current); setState('live'); }).catch(() => { if (!gone) setState('flat'); }); // no WebGL: the flat drawing stays
    return () => { gone = true; scene.current?.stop(); };
  }, []);
  useEffect(() => scene.current?.select(hit), [[...hit].join()]);
  return <section class="trydag" aria-label="Try a dbt selector">
    <div class="td-graph" tabIndex={0} role="group" aria-label="Project graph"><div class={`td-stage ${state}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <svg viewBox="0 0 984 222" role="img" aria-label={`Selected: ${[...hit].join(', ') || 'nothing'}`}>
        {dag.edges.map(([a, b]) => { const [x1, y1] = pos.get(a)!, [x2, y2] = pos.get(b)!, s = x1 + W, m = (s + x2) / 2; return <path key={a + b} class={hit.has(a) && hit.has(b) ? 'on' : ''} d={`M${s} ${y1 + H / 2}C${m} ${y1 + H / 2} ${m} ${y2 + H / 2} ${x2} ${y2 + H / 2}`} />; })}
        {dag.nodes.map((n) => { const [x, y] = pos.get(n.name)!; return <g key={n.name} class={`${LAYER[n.layer]} ${hit.has(n.name) ? 'on' : ''}`}><rect x={x} y={y} width={W} height={H} rx="9" /><text x={x + W / 2} y={y + 21.5} text-anchor="middle">{n.name}</text></g>; })}
      </svg></div></div>
    <div class="td-bar">
      <label class="td-cmd"><span>dbt ls --select</span><input id="selector" value={text} spellcheck={false} autocapitalize="off" autocomplete="off" aria-label="Selector" onInput={(e) => setText(e.currentTarget.value)} /></label>
      <div class="td-ideas">{ideas.map((i) => <button key={i} aria-pressed={i === text} onClick={() => setText(i)}>{i}</button>)}</div>
      <p class={`td-said ${error ? 'warn' : ''}`} aria-live="polite">{error || `${hit.size} of ${dag.nodes.length} selected`}</p>
    </div>
  </section>;
}
