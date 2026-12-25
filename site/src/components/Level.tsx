import { useEffect, useState } from 'preact/hooks'; import { progress } from '../lib/progress'; import { earned, rewards, type Counts } from '../lib/rewards'; import './rewards.css';
/** The level in the header. It also shows a short message when something is earned. */
export default function Level({ counts, base, here }: { counts: Counts; base: string; here: boolean }) {
  const [r, setR] = useState(() => rewards({ done: [], answers: {}, exams: [] }, counts)), [news, setNews] = useState<ReturnType<typeof earned>>([]);
  useEffect(() => {
    let last = rewards(progress.value, counts), timer = 0; setR(last);
    const off = progress.subscribe((p) => { const now = rewards(p, counts), got = earned(last, now); last = now; setR(now); if (!got.length) return; setNews(got); clearTimeout(timer); timer = self.setTimeout(() => setNews([]), 7000); });
    return () => { off(); clearTimeout(timer); };
  }, []);
  const share = r.to ? (r.points - r.from) / (r.to - r.from) : 1;
  return <><a class="level" href={`${base}progress/`} aria-label={`Level ${r.level}, see your progress`} aria-current={here ? 'page' : undefined} title={`${r.points} points`}><i style={{ '--p': `${share * 100}%` }} /><span>Level</span> {r.level}</a>
    <div class="news" role="status">{news.map((n) => <a key={n.title + n.text} href={`${base}progress/`}>{n.image ? <img src={`${base}awards/${n.image}.png`} alt="" width="44" height="44" /> : <i class="news-level">{n.title.replace('Level ', '')}</i>}<span><strong>{n.title}</strong>{n.text}</span></a>)}</div></>;
}
