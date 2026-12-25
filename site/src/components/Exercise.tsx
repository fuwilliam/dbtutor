import { useEffect, useState } from 'preact/hooks'; import type { Exercise as E } from '../lib/content'; import { markDone, progress } from '../lib/progress'; import { TOPICS } from '../lib/quiz'; import Text from './Text'; import Workbench from './Workbench'; import './exercise.css';
interface Link { id: string; title: string }
export default function Exercise({ e, n, total, prev, next, base, notes }: { notes?: { title: string; href: string }; e: E; n: number; total: number; prev?: Link; next?: Link; base: string }) {
  const [hints, setHints] = useState(0), [solved, setSolved] = useState(false), [before, setBefore] = useState(false), [tried, setTried] = useState(false), [helped, setHelped] = useState(false), url = (l: Link) => `${base}learn/${l.id}/`;
  useEffect(() => setBefore(progress.value.done.includes(e.id)), []);
  const intro = <>
    <nav class="ex-nav" aria-label="Exercises"><a href={`${base}learn/#topic-${e.topic}`}>{TOPICS[e.topic]}</a><span>{n} of {total}</span>{prev && <a class="step" href={url(prev)} aria-label={`Previous: ${prev.title}`}>‹</a>}{next && <a class="step" href={url(next)} aria-label={`Next: ${next.title}`}>›</a>}</nav>
    <h1>{e.title}</h1><div class="ex-learn"><p><Text>{e.learn.text}</Text></p><pre>{e.learn.code}</pre>{notes && <a href={notes.href}>Study notes: {notes.title}</a>}</div>
    <h2>Your task</h2><p class="ex-brief"><Text>{e.brief}</Text></p>
    {before && !solved && <p class="ex-before"><span class="tick ok" /> You've solved this one before.</p>}
  </>;
  const extra = <>
    {solved && <div class="ex-solved" role="status"><h2>Solved</h2><p><Text>{e.takeaway}</Text></p>{helped && <p>You opened the solution, so this doesn't count towards medals yet. Come back and solve it without.</p>}<div class="row">{next ? <a class="btn primary" href={url(next)}>Next exercise</a> : <a class="btn primary" href={`${base}exam/`}>Try the mock exam</a>}<a href={e.docs} target="_blank" rel="noreferrer">Read the docs</a></div></div>}
    <div class="ex-hints">{hints > 0 && <><h2>Hints</h2><ol>{e.hints.slice(0, hints).map((h) => <li key={h}><Text>{h}</Text></li>)}</ol></>}
      {hints < e.hints.length ? <button onClick={() => setHints(hints + 1)}>{hints ? 'Another hint' : 'Show a hint'}</button> : !tried ? <p class="dim">Stuck? Check your work once and you can open the solution.</p> : e.solution.commands && <details onToggle={(ev) => { if (ev.currentTarget.open) setHelped(true); }}><summary>Show the commands</summary><pre class="cmd">{e.solution.commands.join('\n')}</pre></details>}</div>
  </>;
  return <Workbench files={e.files} setup={e.setup} afterSetup={e.after_setup} open={e.open} suggestions={e.try} checks={e.checks} intro={intro} extra={extra} solution={tried && hints >= e.hints.length && e.solution.files ? [e.solution.files, ...(e.solution.then ? [e.solution.then] : [])] : undefined} onSolution={() => setHelped(true)} onCheck={(r) => { if (r.every((c) => c.ok)) { setSolved(true); markDone(e.id, helped); } else setTried(true); }} />;
}
