import { useEffect, useMemo, useRef, useState } from 'preact/hooks'; import type { SectionLink } from '../lib/content'; import { needsWork, progress, record, today } from '../lib/progress'; import { TOPICS, rng, shuffle, type Question as Q } from '../lib/quiz'; import { SESSION, session } from '../lib/session'; import Question from './Question'; import Text from './Text'; import './quiz.css';
type Only = 'session' | 'all' | 'new' | 'missed';
export default function Practice({ bank, sections, base }: { bank: Q[]; sections: SectionLink[]; base: string }) {
  const [start] = useState(() => { const p = new URLSearchParams(location.search), s = sections.find((s) => s.id === p.get('section')); return { section: s, topic: p.get('topic') ?? '0' }; });
  const [scope, setScope] = useState(start.section ? `s:${start.section.id}` : start.topic), [only, setOnly] = useState<Only>(start.section ? 'all' : 'session'), [seed, setSeed] = useState(() => String(Math.random())), [i, setI] = useState(0), [said, setSaid] = useState<Record<string, boolean>>({}), top = useRef<HTMLDivElement>(null);
  const list = useMemo(() => {
    const a = progress.value.answers, section = sections.find((s) => `s:${s.id}` === scope), pool = bank.filter((q) => (section ? section.questions.includes(q.id) : scope === '0' || q.topic === +scope));
    return only === 'session' ? session(pool, a, today(), seed) : shuffle(pool.filter((q) => only === 'all' || (only === 'missed' ? needsWork(a[q.id]) : !a[q.id])), rng(seed));
  }, [bank, scope, only, seed]);
  useEffect(() => { setI(0); setSaid({}); }, [list]);
  const q = list[i], answered = q && q.id in said, missed = Object.values(progress.value.answers).filter(needsWork).length, notes = (id: string) => { const s = sections.find((s) => s.questions.includes(id))!; return <a href={`${base}study/${s.topic}/#${s.id}`}>Study notes: {s.title}</a>; };
  const right = list.filter((q) => said[q.id]).length, total = Object.keys(said).length, wrong = list.filter((q) => said[q.id] === false);
  return <div ref={top} class="quiz">
    <div class="bar-top"><div class="row"><select aria-label="Topic" value={scope} onChange={(e) => setScope(e.currentTarget.value)}><option value="0">All topics</option>{start.section && <option value={`s:${start.section.id}`}>{start.section.title}</option>}{Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select aria-label="Questions" value={only} onChange={(e) => setOnly(e.currentTarget.value as Only)}><option value="session">Short session ({SESSION})</option><option value="all">All questions</option><option value="new">New to me</option><option value="missed">Ones I missed ({missed})</option></select></div><span class="dim">{q ? `Question ${i + 1} of ${list.length}` : ''}</span></div>
    {q ? <><Question key={q.id + seed} q={q} seed={seed} onAnswer={(ok) => { record(q.id, ok); setSaid((s) => ({ ...s, [q.id]: ok })); }} />{answered && <p class="quiz-notes">{notes(q.id)}</p>}</>
      : !list.length ? <p>{only === 'missed' ? 'Nothing to review. Questions you miss show up here until you get them right on two different days.' : 'No questions match.'}</p>
      : <div class="quiz-end"><h2>{right} of {total} right</h2>{wrong.length > 0 && <><p>The ones you missed come back on another day.</p><ul>{wrong.map((q) => <li key={q.id}><p><Text>{q.q}</Text></p>{notes(q.id)}</li>)}</ul></>}</div>}
    <div class="quiz-foot">{q ? <button class={answered ? 'primary' : ''} onClick={() => { setI(i + 1); top.current?.scrollIntoView({ block: 'nearest' }); }}>{!answered ? 'Skip' : i + 1 < list.length ? 'Next question' : 'See how you did'}</button> : <button class="primary" onClick={() => { setSeed(String(Math.random())); setOnly('session'); }}>Start a new session</button>}</div>
  </div>;
}
