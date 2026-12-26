import { useMemo, useState } from 'preact/hooks';
import { answered, domcState, grade, options, type Question as Q, type Value } from '../lib/quiz';
import { credit } from '../lib/partial'; import Text from './Text'; import Workbench from './Workbench'; import './question.css';
interface Props { q: Q; onAnswer?: (correct: boolean, score: number) => void; compact?: boolean; seed?: string; value?: Value; onValue?: (v: Value) => void; mode?: 'practice' | 'exam' | 'review' }
/** practice: immediate feedback. exam: controlled, no feedback. review: read-only with the answer shown. */
export default function Question({ q, onAnswer, compact, seed: given, value, onValue, mode = 'practice' }: Props) {
  const [own] = useState(() => given ?? String(Math.random())), seed = given ?? own, [local, setLocal] = useState<Value>(), [checked, setChecked] = useState(false), [trying, setTrying] = useState(false);
  const v = onValue || mode === 'review' ? value : local, opts = useMemo(() => options(q, seed), [q, seed]);
  const shown = mode === 'review' || checked, correct = shown && grade(q, v, seed);
  const finish = (val: Value) => { setChecked(true); onAnswer?.(grade(q, val, seed), credit(q, val, seed)); };
  const set = (val: Value) => { if (shown) return; onValue ? onValue(val) : setLocal(val); if (q.type === 'domc' && mode === 'practice' && answered(q, val, seed)) finish(val); };
  const arr = (v as string[]) ?? [], keys = [q.a ?? []].flat();
  const mark = (ok: boolean, picked: boolean) => (!shown ? (picked ? 'picked' : '') : ok ? 'right' : picked ? 'wrong' : '');
  return (
    <article class={`q q-${q.type} ${compact ? 'compact' : ''}`}>
      <h2><Text>{q.q}</Text></h2>
      {q.code && q.type !== 'hotspot' && <pre class="q-given" tabIndex={0}>{q.code}</pre>}
      {q.type === 'mc' && <div class="q-opts" role="radiogroup" aria-label="Answers">{opts.map((o) => <button key={o} role="radio" aria-checked={v === o} disabled={shown} class={mark(keys.includes(o), v === o)} onClick={() => set(o)}><span><Text>{o}</Text></span></button>)}</div>}
      {q.type === 'domc' && (() => { const said = (v as boolean[]) ?? [], state = domcState(q, opts, said), i = state === 'open' ? said.length : said.length - 1;
        return <div class="q-domc"><p class="dim">Options appear one at a time. You can't go back.</p>{said.slice(0, i).map((_, k) => <p key={k} class="past">{opts[k]} <span>No</span></p>)}{(state === 'open' || shown) && opts[i] !== undefined && <div class="now"><p><Text>{opts[i]}</Text></p>{state === 'open' ? <div class="row"><button onClick={() => set([...said, true])}>Yes, this is correct</button><button onClick={() => set([...said, false])}>No, not this one</button></div> : <p class="dim">You said {said[i] ? 'yes' : 'no'}.</p>}</div>}{state !== 'open' && !shown && <p>Answer recorded.</p>}{shown && <p>Correct answer: <strong>{keys[0]}</strong></p>}</div>; })()}
      {q.type === 'fill' && <div class="q-fill"><input aria-label="Your answer" autocomplete="off" autocapitalize="off" spellcheck={false} readOnly={shown} value={(v as string) ?? ''} onInput={(e) => set(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter' && mode === 'practice' && !shown && answered(q, v, seed)) finish(v); }} />{shown && !correct && <p>Expected <code>{q.accept![0]}</code></p>}</div>}
      {q.type === 'match' && <div class="q-match">{q.pairs!.map(([l, r], i) => <label key={l}><code>{l}</code><select disabled={shown} class={shown ? (arr[i] === r ? 'right' : 'wrong') : ''} value={arr[i] ?? ''} onChange={(e) => { const n = q.pairs!.map((_, k) => arr[k] ?? ''); n[i] = e.currentTarget.value; set(n); }}><option value="">Choose…</option>{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>{shown && arr[i] !== r && <small>{r}</small>}</label>)}</div>}
      {q.type === 'hotspot' && <div class="q-code" role="radiogroup" aria-label="Lines of code">{q.code!.split('\n').map((l, i) => <button key={i} role="radio" aria-checked={v === i + 1} aria-label={`Line ${i + 1}: ${l}`} disabled={shown} class={mark(q.line === i + 1, v === i + 1)} onClick={() => set(i + 1)}><i>{i + 1}</i><span>{l || ' '}</span></button>)}</div>}
      {q.type === 'build' && <div class="q-build"><div><h3>Your order</h3><ol>{arr.map((s, i) => <li key={s}><button disabled={shown} class={shown ? (q.steps![i] === s ? 'right' : 'wrong') : 'picked'} aria-label={`Remove ${s}`} onClick={() => set(arr.filter((x) => x !== s))}>{s}</button></li>)}</ol>{!arr.length && <p class="dim">Pick the first step. One option isn't needed.</p>}</div><div><h3>Steps</h3>{opts.filter((o) => !arr.includes(o)).map((o) => <button key={o} disabled={shown} onClick={() => set([...arr, o])}>{o}</button>)}</div>{shown && !correct && <p class="full">Correct order: {q.steps!.map((s, i) => `${i + 1}. ${s}`).join('  ')}</p>}</div>}
      <div class="row">
        {mode === 'practice' && !shown && q.type !== 'domc' && <button class="primary" disabled={!answered(q, v, seed)} onClick={() => finish(v)}>Check answer</button>}
        {q.try && mode !== 'exam' && !trying && <button onClick={() => setTrying(true)}>Test it yourself</button>}
      </div>
      {shown && <div class={`q-why ${correct ? 'pass' : 'fail'}`} role="status"><strong>{correct ? 'Correct.' : v === undefined ? 'Not answered.' : mode === 'practice' && credit(q, v, seed) > 0 ? `Partly right (${Math.round(credit(q, v, seed) * 100)}%).` : 'Not quite.'}</strong> <span><Text>{q.why}</Text></span> <a href={`https://docs.getdbt.com${q.docs}`} target="_blank" rel="noreferrer">Read the docs</a></div>}
      {trying && q.try && <Workbench key={q.id} files={q.try.files ?? {}} setup={q.try.setup} afterSetup={q.try.files_after} open={Object.keys({ ...q.try.files_after, ...q.try.files })[0] ?? 'models/marts/fct_orders.sql'} suggestions={q.try.run.map((r) => r.cmd)} height="22rem" />}
    </article>
  );
}
