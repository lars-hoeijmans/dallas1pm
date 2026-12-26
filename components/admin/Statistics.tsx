'use client';

import { useEffect, useRef, useState } from 'react';
import { dayInWords } from '@/lib/gigs';
import { ranges, type Counted, type Stats } from '@/lib/stats';
import { api, say } from './api';
import { Card } from './fields';
import { Icon } from './Icon';
import { useAdmin } from './store';

export const number = (n: number) => n.toLocaleString('en-GB');
const short = (day: string) => dayInWords(day, true).split(' ').slice(1, 3).join(' ');
const visitors = (n: number) => `${number(n)} ${n === 1 ? 'visitor' : 'visitors'}`;

type Counts = keyof NonNullable<Stats['before']>;

/** How a number did against the same number of days before it. */
export function Change({ s, of }: { s: Stats; of: Counts }) {
  if (!s.before) return null;
  const [now, was] = [s[of], s.before[of]];
  return <small className={now > was ? 'more-than' : ''}>{now !== was && <Icon name={now > was ? 'up' : 'down'} size={16} />}{now === was ? 'Same as before' : `${now > was ? 'Up' : 'Down'} from ${number(was)}`}</small>;
}

const Tiles = ({ s }: { s: Stats }) => (
  <dl className="numbers">
    {([['Visitors', 'visitors'], ['Visits', 'views'], ['Downloads', 'downloads'], ['Gig requests', 'requests']] as const).map(([name, k]) => <div key={k}><dt>{name}</dt><dd>{number(s[k])}</dd><Change s={s} of={k} /></div>)}
  </dl>
);

/** Visitors over time. Point at a bar, or walk through them with the arrow keys. */
export function Bars({ line }: { line: Stats['line'] }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(4, ...line.map((b) => b.n));
  // Round numbers on the axis: 1, 2 or 5 times a power of ten.
  const rough = top / 3, size = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * size).find((v) => v >= rough)!);
  const max = Math.ceil(top / step) * step;
  const marks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  const name = (b: Stats['line'][number]) => (b.from === b.to ? dayInWords(b.from, true) : `${short(b.from)} to ${short(b.to)}`);
  const shown = at === null ? null : line[at];
  const keys = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) { e.preventDefault(); setAt((i) => Math.min(line.length - 1, Math.max(0, (i ?? line.length) + by))); }
  };
  return (
    <figure className="bars">
      <div className="plot" tabIndex={0} role="group" aria-label="Visitors over time. Use the arrow keys to go through them." onKeyDown={keys} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}>
        {marks.map((m) => <i key={m} className="mark" style={{ bottom: `${(m / max) * 100}%` }} aria-hidden="true"><small>{number(m)}</small></i>)}
        <div className="cols" aria-hidden="true">{line.map((b, i) => <span key={b.from} className={at === i ? 'on' : ''} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}><b style={{ height: `${(b.n / max) * 100}%` }} /></span>)}</div>
        {shown && <div className="tip" role="status" style={{ left: `${Math.min(84, Math.max(16, ((at! + 0.5) / line.length) * 100))}%` }}><b>{visitors(shown.n)}</b>{name(shown)}</div>}
      </div>
      <figcaption aria-hidden="true"><span>{short(line[0].from)}</span><span>{short(line[Math.floor(line.length / 2)].from)}</span><span>{short(line.at(-1)!.to)}</span></figcaption>
      <div className="hide"><table><caption>Visitors over time</caption><tbody>{line.map((b) => <tr key={b.from}><th>{name(b)}</th><td>{b.n}</td></tr>)}</tbody></table></div>
    </figure>
  );
}

/** Names with a bar and a number, the biggest first. */
function Ranking({ rows, none }: { rows: Counted[]; none: string }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return <p className="muted">{none}</p>;
  const most = rows[0].n;
  return (
    <>
      <ol className="ranking">{(all ? rows : rows.slice(0, 8)).map((r) => <li key={r.name + r.also}><span>{r.name}{r.also && <small>{r.also}</small>}</span><b>{number(r.n)}</b><i aria-hidden="true"><i style={{ width: `${(r.n / most) * 100}%` }} /></i></li>)}</ol>
      {rows.length > 8 && <button type="button" className="btn quiet" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${rows.length}`}</button>}
    </>
  );
}

const places = { countries: 'Countries', regions: 'Regions', cities: 'Towns' } as const;

export default function Statistics() {
  const { data, toast } = useAdmin();
  const [days, setDays] = useState(30);
  const [more, setMore] = useState<Record<number, Stats>>({});
  const [place, setPlace] = useState<keyof typeof places>('countries');
  const failed = useRef(false);
  // The longer periods are fetched right away, so switching is instant too.
  useEffect(() => {
    let here = true;
    for (const [n] of ranges.slice(1)) api<Stats>('GET', `stats/${n}`).then((s) => here && setMore((m) => ({ ...m, [n]: s })), (e) => { if (here && !failed.current) { failed.current = true; toast(say(e), { bad: true }); } });
    return () => { here = false; };
  }, [toast]);
  const s = days === 30 ? data.stats : more[days];
  const nobody = 'Nothing counted yet in this period.';
  return (
    <>
      <div className="choice period" role="group" aria-label="Period">{ranges.map(([n, name]) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}>{name}</button>)}</div>
      {!s ? <p className="muted">One moment…</p> : <>
        <Tiles s={s} />
        <Card title="Visitors" about={s.visitors > 0 ? `${s.days === 30 ? 'Per day.' : s.days === 90 ? 'Per week.' : 'Per four weeks.'} ${Math.round((s.phones / s.visitors) * 100)}% came on a phone.` : undefined}>{s.visitors ? <Bars key={days} line={s.line} /> : <p className="muted">{nobody}</p>}</Card>
        <div className="board even"><div>
        <Card title="Where they come from" side={<div className="choice small places" role="group" aria-label="Kind of place">{(Object.keys(places) as (keyof typeof places)[]).map((k) => <button key={k} type="button" aria-pressed={place === k} onClick={() => setPlace(k)}>{places[k]}</button>)}</div>}>
          <Ranking key={place + days} rows={s[place]} none={nobody} />
          {place !== 'countries' && s[place].length > 0 && <small className="below">An estimate, based on the internet connection. On a phone it is often the nearest big city.</small>}
        </Card>
        </div><div>
        <Card title="Downloads"><Ranking key={days} rows={s.files} none="Nobody downloaded a file in this period." /></Card>
        <Card title="How they found the site"><Ranking key={days} rows={s.sources} none={nobody} /></Card>
        </div></div>
      </>}
      <p className="muted small">{data.stats.since ? `Counting since ${dayInWords(data.stats.since)}. ` : 'Counting starts with the next visitor. '}A visitor counts once a day, a visit every time. There are no cookies, and nothing is kept that leads back to a person.</p>
    </>
  );
}
