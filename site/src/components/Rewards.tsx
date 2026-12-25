import { progress } from '../lib/progress'; import { rewards, type Counts } from '../lib/rewards'; import './rewards.css';
export default function Rewards({ counts, base }: { counts: Counts; base: string }) {
  const r = rewards(progress.value, counts), left = r.to ? r.to - r.points : 0, share = r.to ? (r.points - r.from) / (r.to - r.from) : 1;
  return <>
    <div class="rw-level"><strong>{r.level}</strong><div><h2>Level {r.level}</h2><div class="meter"><i style={{ width: `${share * 100}%` }} /></div><p>{r.points} points{r.to ? `, ${left} to level ${r.level + 1}` : ', the top level'}</p></div>
      <dl><div><dt>Exercises solved</dt><dd>{r.solved}</dd></div><div><dt>Questions right</dt><dd>{r.right}</dd></div><div><dt>Mock exams</dt><dd>{progress.value.exams.length}</dd></div></dl></div>
    <h2>Topic medals</h2>
    <ul class="rw-medals">{r.medals.map((m) => <li key={m.topic}><img class={m.medal ? '' : 'locked'} src={`${base}awards/${m.medal ?? 'bronze'}.png`} alt={m.medal ? `${m.medal} medal` : 'No medal yet'} width="64" height="64" /><div><h3>{m.name}</h3><p>{m.next ?? 'Gold medal earned'}</p></div>
      <p class="rw-links"><a href={`${base}learn/#topic-${m.topic}`}>{m.exercises[0]} of {m.exercises[1]} exercises</a><a href={`${base}practice/?topic=${m.topic}`}>{m.questions[0]} of {m.questions[1]} questions</a></p></li>)}</ul>
    <h2>Trophies</h2>
    <ul class="rw-trophies">{r.trophies.map((t) => { const got = t.have >= t.need; return <li key={t.id}><img class={got ? '' : 'locked'} src={`${base}awards/${t.image}.png`} alt="" width="88" height="88" /><h3>{t.name}</h3><p>{got ? 'Earned' : t.how}</p>{!got && t.need > 1 && <p>{t.have} of {t.need}</p>}</li>; })}</ul>
  </>;
}
