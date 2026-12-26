'use client';

import { useState, type ReactNode } from 'react';
import { dayInWords, titleOf, today, type GigRow } from '@/lib/gigs';
import { Card } from './fields';
import { Finds } from './finds';
import { GigWindow, Row, sorted, Troubles } from './gigs';
import { Go } from './Go';
import { Icon, type IconName } from './Icon';
import { When } from './manage';
import { whatChanged } from './pages';
import { Bars, Change, number } from './Statistics';
import { useAdmin } from './store';

const until = (day: string) => {
  const n = Math.round((Date.parse(day) - Date.parse(today())) / 864e5);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
};

const Tile = ({ href, icon, name, value, about, change }: { href: string; icon: IconName; name: string; value: ReactNode; about: string; change?: ReactNode }) => (
  <Go href={href} className="stat"><span><Icon name={icon} size={18} />{name}</span><span><b>{value}</b>{change}</span><small>{about}</small></Go>
);
const All = ({ href, children }: { href: string; children: ReactNode }) => <Go href={href} className="all">{children}<Icon name="next" size={18} /></Go>;

/** The first page: what needs an answer, what is coming up, and how the site is doing. */
export default function Dashboard() {
  const { me, data, storage } = useAdmin();
  const { admin, stats: s } = data;
  const [open, setOpen] = useState<GigRow | 'add' | null>(null);
  const { fresh, coming } = sorted(data.gigs);
  const next = coming.find((r) => r.status === 'confirmed' && r.gig.day);
  const list = (rows: GigRow[]) => <ul className="gigs">{rows.map((r) => <Row key={r.id} row={r} onOpen={() => setOpen(r)} />)}</ul>;
  return (
    <>
      <header className="head">
        <div><h1>Hello {me.name.split(' ')[0]}</h1><p>{dayInWords(today()).replace(/ \d+$/, '')}</p></div>
        {admin && <button type="button" className="btn red" onClick={() => setOpen('add')}><Icon name="plus" size={20} />Add a gig</button>}
      </header>
      {admin && storage === 'none' && <p className="note strong">File storage is not connected yet, so photos, songs and files cannot be uploaded. Texts can be changed already. The README explains how to connect it.</p>}
      {admin && <Troubles fault={admin.fault} late={admin.late} />}
      <div className="stats">
        <Tile href="/admin/gigs" icon="contact" name="New requests" value={fresh.length} about={fresh.length ? 'To be answered' : 'All answered'} />
        <Tile href="/admin/gigs" icon="gigs" name="Next gig" value={next ? until(next.gig.day) : 'None yet'} about={next ? titleOf(next.gig) : 'Nothing confirmed'} />
        <Tile href="/admin/statistics" icon="people" name="Visitors" value={number(s.visitors)} about="Last 30 days" change={<Change s={s} of="visitors" />} />
        <Tile href="/admin/statistics" icon="downloads" name="Downloads" value={number(s.downloads)} about="Last 30 days" change={<Change s={s} of="downloads" />} />
      </div>
      <div className="board">
        <div>
          {fresh.length > 0 && <Card title="New requests" about={admin ? undefined : 'An admin answers these.'} side={<All href="/admin/gigs">All gigs</All>}>{list(fresh.slice(0, 3))}</Card>}
          {admin && <Finds short />}
          <Card title="Coming up" side={fresh.length ? undefined : <All href="/admin/gigs">All gigs</All>}>{coming.length ? list(coming.slice(0, 4)) : <p className="muted">No gigs planned yet.{admin && ' Got one by phone or email? Add it here too.'}</p>}</Card>
        </div>
        <div>
          <Card title="Visitors per day" side={<All href="/admin/statistics">Statistics</All>}>{s.visitors ? <Bars line={s.line} /> : <p className="muted">Nothing counted yet.</p>}</Card>
          {admin && admin.versions.length > 0 && (
            <Card title="Latest changes" side={<All href="/admin/history">History</All>}>
              <ol className="latest">{admin.versions.slice(0, 4).map((v) => <li key={v.id}><span><b>{v.author}</b> changed {whatChanged(v.changed)}</span><small><When at={v.at} /></small></li>)}</ol>
            </Card>
          )}
        </div>
      </div>
      <GigWindow open={open} onClose={() => setOpen(null)} />
    </>
  );
}
