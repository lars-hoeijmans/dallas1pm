'use client';

import { api } from './api';
import { sorted, Row } from './gigs';
import { Go } from './Go';
import { Icon } from './Icon';
import { openTasks, otherPages, sitePages } from './pages';
import { Tiles } from './Statistics';
import { useAdmin } from './store';

export default function Overview() {
  const { me, data, draft, storage } = useAdmin();
  const admin = me.role === 'admin';
  const { fresh, coming } = sorted(data.gigs);
  const tasks = admin ? openTasks(draft) : [];
  const next = coming.slice(0, 3);
  const open = () => window.history.pushState(null, '', '/admin/gigs');
  return (
    <>
      <header className="head"><h1>Hello {me.name.split(' ')[0]}</h1><a className="btn" href="/admin/live" target="_blank" rel="noreferrer"><Icon name="out" size={20} />View the site</a></header>
      {admin && storage === 'none' && <p className="note strong">File storage is not connected yet, so photos, songs and files cannot be uploaded. Texts can be changed already. The README explains how to connect it.</p>}
      {fresh.length > 0 && <Go href="/admin/gigs" className={`alert ${admin ? '' : 'calm'}`}><Icon name="gigs" /><span><b>{fresh.length === 1 ? 'One new gig request' : `${fresh.length} new gig requests`}</b>{admin ? 'Have a look and write back.' : 'An admin answers these.'}</span><Icon name="next" /></Go>}
      {tasks.length > 0 && (
        <section className="card tasks">
          <header><div><h2>Still to do</h2><p>The site shows placeholder text here until you fill it in.</p></div></header>
          <ul>{tasks.map((t) => <li key={t.slug}><Go href={`/admin/${t.slug}`}><i aria-hidden="true" /><span>{t.text}</span><Icon name="next" size={20} /></Go></li>)}</ul>
        </section>
      )}
      {(next.length > 0 || !admin) && <section className="gig-part"><h2>Next gigs</h2>{next.length ? <ul className="gigs">{next.map((r) => <Row key={r.id} row={r} onOpen={open} />)}</ul> : <p className="muted">No gigs planned yet.</p>}</section>}
      <section className="gig-part"><header><h2>Last 30 days on the site</h2><Go className="btn quiet" href="/admin/statistics">See all</Go></header><Tiles s={data.stats} /></section>
      {admin && <>
        <h2 className="sub">What do you want to change?</h2>
        <div className="tiles">
          {sitePages.map((p) => <Go key={p.slug} href={`/admin/${p.slug}`} className="tile"><Icon name={p.slug} size={26} /><b>{p.title}</b><span>{p.about}</span></Go>)}
        </div>
      </>}
      <div className="more">
        <Go href="/admin/gigs"><Icon name="gigs" />Gigs<Icon name="next" size={20} /></Go>
        <Go href="/admin/statistics"><Icon name="statistics" />Statistics<Icon name="next" size={20} /></Go>
        {otherPages.filter((p) => admin || !p.admin).map((p) => <Go key={p.slug} href={`/admin/${p.slug}`}><Icon name={p.slug} />{p.title}<Icon name="next" size={20} /></Go>)}
        <button type="button" className="link" onClick={async () => { await api('POST', 'logout').catch(() => {}); location.href = '/admin/login'; }}>Sign out</button>
      </div>
    </>
  );
}
