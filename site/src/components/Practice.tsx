import { useEffect, useMemo, useRef, useState } from 'preact/hooks'; import { progress, record } from '../lib/progress'; import { TOPICS, rng, shuffle, type Question as Q, type Topic } from '../lib/quiz'; import Question from './Question'; import './quiz.css';
export default function Practice({ bank }: { bank: Q[] }) {
  const start = new URLSearchParams(location.search).get('topic') ?? '0', [topic, setTopic] = useState(+start), [only, setOnly] = useState('all'), [seed, setSeed] = useState(() => String(Math.random())), [i, setI] = useState(0), [answered, setAnswered] = useState(false), top = useRef<HTMLDivElement>(null);
  const list = useMemo(() => { const a = progress.value.answers; return shuffle(bank.filter((q) => (!topic || q.topic === topic) && (only === 'all' || (only === 'missed' ? a[q.id] && !a[q.id].last : !a[q.id]))), rng(seed)); }, [bank, topic, only, seed]);
  useEffect(() => { setI(0); setAnswered(false); }, [list]);
  const q = list[i], stats = Object.values(progress.value.answers), missed = stats.filter((a) => !a.last).length;
  return <div ref={top} class="quiz">
    <div class="bar-top"><div class="row"><select aria-label="Topic" value={topic} onChange={(e) => setTopic(+e.currentTarget.value)}><option value={0}>All topics</option>{Object.entries(TOPICS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><select aria-label="Questions" value={only} onChange={(e) => setOnly(e.currentTarget.value)}><option value="all">All questions</option><option value="new">New to me</option><option value="missed">Ones I missed ({missed})</option></select></div><span class="dim">{list.length ? `Question ${Math.min(i + 1, list.length)} of ${list.length}` : ''}</span></div>
    {q ? <Question key={q.id + seed} q={q} seed={seed} onAnswer={(ok) => { record(q.id, ok); setAnswered(true); }} /> : <p>{list.length ? 'That was the last one.' : only === 'missed' ? 'Nothing to review here. Questions you miss will show up.' : 'No questions match.'}</p>}
    <div class="quiz-foot">{q ? <button class={answered ? 'primary' : ''} onClick={() => { setI(i + 1); setAnswered(false); top.current?.scrollIntoView({ block: 'nearest' }); }}>{answered ? 'Next question' : 'Skip'}</button> : <button onClick={() => { setSeed(String(Math.random())); setOnly('all'); }}>Start over</button>}</div>
  </div>;
}
