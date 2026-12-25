import type { ComponentChildren } from 'preact'; import { useEffect, useRef, useState } from 'preact/hooks';
import { check, ready, reset, run, status, tree, workspace, write, type CheckResult, type CheckSpec, type Files } from '../lib/runtime';
import Editor from './Editor'; import './workbench.css';
interface Props { files: Files; setup?: string[]; afterSetup?: Files; open?: string; suggestions?: string[]; checks?: CheckSpec[]; onCheck?: (r: CheckResult[]) => void; onCommand?: (line: string, ok: boolean) => void; height?: string; /** Shown one step at a time, so a test can be seen failing before the fix. */ solution?: Files[]; onSolution?: () => void; /** With an intro, the workbench fills the window: text and checks on the left, files and terminal on the right. */ intro?: ComponentChildren; extra?: ComponentChildren }
const folder = (f: string) => f.split('/').slice(0, -1).join('/');
type Block = { cmd: string; text: string; ok?: boolean };
const COLORS: Record<string, string> = { 31: 'fail', 32: 'pass', 33: 'warn' };
function Ansi({ text }: { text: string }) { let cls = ''; return <>{text.split(/(\x1b\[[0-9;]*m)/).map((s, i) => { const m = s.match(/^\x1b\[([0-9;]*)m$/); if (m) { cls = COLORS[m[1]] ?? ''; return null; } return cls ? <span key={i} class={cls}>{s}</span> : s; })}</>; }
export default function Workbench({ files, setup = [], afterSetup = {}, open, suggestions = [], checks, onCheck, onCommand, height = '34rem', solution, onSolution, intro, extra }: Props) {
  const [docs, setDocs] = useState<Record<string, string>>({}), [path, setPath] = useState(open ?? ''), [blocks, setBlocks] = useState<Block[]>([]), [busy, setBusy] = useState('Preparing the project'), [line, setLine] = useState(''), [results, setResults] = useState<CheckResult[]>(), [lost, setLost] = useState(false), [error, setError] = useState(''), [naming, setNaming] = useState(false), [step, setStep] = useState(0), [edited, setEdited] = useState(false), [asking, setAsking] = useState(false);
  const dirty = useRef<Files>({}), mine = useRef(0), past = useRef<string[]>([]), cursor = useRef(0), log = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), alive = useRef(true);
  const st = status.value;
  async function start() {
    setBusy('Preparing the project'); setLost(false); setStep(0); setEdited(false); setAsking(false); setError(''); setBlocks([]); setResults(undefined); dirty.current = {};
    try { const p = reset(files, setup, afterSetup); mine.current = workspace.value; await p; const t = await tree(); if (!alive.current) return; setDocs(t); setPath((p) => (p in t ? p : open && open in t ? open : Object.keys(t)[0])); setBusy(''); }
    catch (e) { if (alive.current) { setError((e as Error).message); setBusy(''); } }
  }
  useEffect(() => { alive.current = true; start(); const off = workspace.subscribe((v) => { if (mine.current && v !== mine.current) setLost(true); }); return () => { alive.current = false; off(); }; }, []);
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [blocks]);
  const save = async () => { const d = dirty.current; dirty.current = {}; if (Object.keys(d).length) await write(d); };
  async function exec(cmd: string) {
    cmd = cmd.trim(); if (!cmd || busy) return;
    past.current.push(cmd); cursor.current = past.current.length; setLine('');
    if (cmd === 'clear') { setBlocks([]); return; }
    setBusy(cmd); setBlocks((b) => [...b.slice(-30), { cmd, text: '' }]);
    const last = (f: (b: Block) => Block) => setBlocks((b) => [...b.slice(0, -1), f(b[b.length - 1])]);
    try { await save(); let buf = '', timer = 0; const flush = () => { timer = 0; const t = buf; buf = ''; last((b) => ({ ...b, text: b.text + t })); };
      const ok = await run(cmd, (t) => { buf += t; timer ||= self.setTimeout(flush, 30); }); clearTimeout(timer); flush(); last((b) => ({ ...b, ok })); setDocs(await tree()); onCommand?.(cmd, ok);
    } catch (e) { last((b) => ({ ...b, ok: false, text: b.text + (e as Error).message })); }
    setBusy(''); input.current?.focus({ preventScroll: true });
  }
  async function verify() { if (!checks || busy) return; setBusy('Checking with dbt'); try { await save(); const r = await check(checks); setResults(r); onCheck?.(r); } catch (e) { setError((e as Error).message); } setBusy(''); }
  const edit = (v: string) => { setEdited(true); dirty.current[path] = v; setDocs((d) => ({ ...d, [path]: v })); };
  function add(p: string) { p = p.trim(); if (!p) { setNaming(false); return; } if (!/^(models|tests|macros|snapshots|seeds)\/[\w/.-]+\.(sql|yml|csv)$/.test(p) || p.includes('..')) { setError('Use a path such as models/marts/name.sql'); return; } setError(''); setNaming(false); if (!(p in docs)) { dirty.current[p] = ''; setDocs((d) => ({ ...d, [p]: '' })); } setPath(p); }
  const list = Object.keys(docs).sort(), started = list.length > 0, folders = [...new Set(list.map(folder))].sort();
  const body = !started ? (error
    ? <div class="wb-boot"><p>dbt couldn't start: {error}</p><button onClick={() => ready().then(start, () => {})}>Try again</button></div>
    : <div class="wb-boot" role="status"><div class="bar" /><p>{st.state === 'loading' ? st.stage : busy}…</p><small>The first visit downloads Python, DuckDB and dbt (about 25 MB). After that they're cached.</small></div>)
  : <div class="wb-main" style={intro ? undefined : { height }}>
      {lost && <div class="wb-lost"><p>The workspace is being used by another exercise.</p><button onClick={start}>Restart this one</button></div>}
      <div class="wb-bar">
        {naming ? <form onSubmit={(e) => { e.preventDefault(); add(new FormData(e.currentTarget).get('path') as string); }}><input name="path" aria-label="New file path" defaultValue="models/marts/new_model.sql" autocomplete="off" autocapitalize="off" spellcheck={false} ref={(el) => { if (el && !el.dataset.on) { el.dataset.on = '1'; el.focus(); el.select(); } }} onKeyDown={(e) => { if (e.key === 'Escape') { setNaming(false); setError(''); } }} /><button>Add</button></form>
          : <><select aria-label="File" value={path} onChange={(e) => setPath(e.currentTarget.value)}>{list.map((f) => <option key={f} value={f}>{f}</option>)}</select><span class="wb-path">{path}</span><button onClick={() => setNaming(true)}>New file</button></>}
        {solution?.[step] && <button disabled={!!busy} onClick={() => { const s = solution[step] as Record<string, string>; Object.assign(dirty.current, s); setDocs((d) => ({ ...d, ...s })); setPath(Object.keys(s)[0] ?? path); setStep(step + 1); setEdited(true); onSolution?.(); }}>{step ? 'Show the fix' : 'Show solution'}</button>}
        {asking ? <><button class="sure" onClick={start}>Discard my changes</button><button onClick={() => setAsking(false)}>Keep them</button></> : <button disabled={!!busy} onClick={() => (edited ? setAsking(true) : start())}>Reset</button>}
      </div>
      <nav class="wb-tree" aria-label="Files">{folders.map((d) => <div key={d}>{d && <p>{d}</p>}{list.filter((f) => folder(f) === d).map((f) => <button key={f} aria-current={f === path ? 'true' : undefined} title={f} onClick={() => setPath(f)}>{f.split('/').pop()}</button>)}</div>)}</nav>
      <div class="wb-edit"><Editor path={path} value={docs[path] ?? ''} onChange={edit} /></div>
      <div class="wb-term">
        <div class="wb-log" ref={log} role="log" aria-label="Terminal output" tabIndex={0}>{!blocks.length && <p class="dim">dbt Core 1.11 on DuckDB. Type help to see what else works here.</p>}{blocks.map((b, i) => <div key={i}><div class="wb-cmd">$ {b.cmd}</div><pre><Ansi text={b.text} /></pre></div>)}</div>
        {suggestions.length > 0 && <div class="wb-chips">{suggestions.map((s) => <button key={s} disabled={!!busy} title="Run this command" onClick={() => exec(s)}>{s}</button>)}</div>}
        <form onSubmit={(e) => { e.preventDefault(); exec(line); }}><label for="wb-in">$</label><input id="wb-in" ref={input} value={line} disabled={!!busy} autocomplete="off" autocapitalize="off" spellcheck={false} aria-label="Terminal command" placeholder={busy ? `${busy}…` : 'dbt build'} onInput={(e) => setLine(e.currentTarget.value)} onKeyDown={(e) => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); cursor.current = Math.max(0, Math.min(past.current.length, cursor.current + (e.key === 'ArrowUp' ? -1 : 1))); setLine(past.current[cursor.current] ?? ''); }} /><button disabled={!!busy}>Run</button></form>
      </div>
      {error && <p class="fail wb-err" role="alert">{error}</p>}
    </div>;
  if (!intro) return <div class="wb">{body}</div>;
  return <div class="wb wb-full">
    <div class="wb-side">
      <div>{intro}</div>
      {checks && <div class="wb-checks"><h2>Checks</h2><ul aria-live="polite">{checks.map((c, i) => { const r = results?.[i]; return <li key={i}><span class={`tick ${r ? (r.ok ? 'ok' : 'no') : ''}`} /><div>{r && <span class="sr">{r.ok ? 'Passed: ' : 'Failed: '}</span>}{c.label}{r && !r.ok && r.detail && <pre>{r.detail}</pre>}</div></li>; })}</ul><button class="primary" disabled={!!busy || !started} onClick={verify}>{busy === 'Checking with dbt' ? 'Checking…' : 'Check my work'}</button></div>}
      {extra}
    </div>
    {body}
  </div>;
}
