import { useEffect, useState } from 'preact/hooks'; import { progress } from '../lib/progress'; import { TOPICS, type Topic } from '../lib/quiz'; import './exercise.css';
interface Item { id: string; title: string; topic: Topic }
export default function ExerciseList({ items, base }: { items: Item[]; base: string }) {
  const [done, setDone] = useState(new Set<string>()), [helped, setHelped] = useState(new Set<string>()); useEffect(() => { setDone(new Set(progress.value.done)); setHelped(new Set(progress.value.helped)); }, []); // saved in this browser, so the server can't know it
  const next = items.find((i) => !done.has(i.id)), count = (l: Item[]) => l.filter((i) => done.has(i.id)).length, solved = count(items);
  return <>
    <div class="ex-top"><div><p><strong>{solved}</strong> of {items.length} solved</p><div class="meter"><i style={{ width: `${(solved / items.length) * 100}%` }} /></div></div>{next && <a class="btn primary" href={`${base}learn/${next.id}/`}>{solved ? 'Continue' : 'Start'}</a>}</div>
    {(Object.keys(TOPICS) as unknown as Topic[]).map((t) => { const l = items.filter((i) => i.topic === +t); return <section class="ex-topic" id={`topic-${t}`} data-topic={t} key={t}>
      <header><h2>{TOPICS[t]}</h2><p>{count(l)} of {l.length}</p></header>
      <ul>{l.map((i) => <li key={i.id}><a href={`${base}learn/${i.id}/`}><span class={`tick ${done.has(i.id) ? 'ok' : ''}`} /><span>{i.title}</span>{done.has(i.id) && (helped.has(i.id) ? <small>with the solution</small> : <span class="sr"> (solved)</span>)}</a></li>)}</ul></section>; })}
  </>;
}
