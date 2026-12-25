'use client';

import Link from 'next/link';
import { api } from './api';
import { Icon } from './Icon';
import { openTasks, otherPages, sitePages } from './pages';
import { useAdmin } from './store';

export default function Overview({ unread }: { unread: number }) {
  const { me, draft, storage } = useAdmin();
  const tasks = openTasks(draft);
  return (
    <>
      <header className="head"><h1>Hello {me.name.split(' ')[0]}</h1><a className="btn" href="/admin/live" target="_blank" rel="noreferrer"><Icon name="out" size={20} />View the site</a></header>
      {storage === 'none' && <p className="note strong">File storage is not connected yet, so photos, songs and files cannot be uploaded. Texts can be changed already. The README explains how to connect it.</p>}
      {unread > 0 && <Link href="/admin/bookings" className="alert"><Icon name="bookings" /><span><b>{unread === 1 ? 'One new booking request' : `${unread} new booking requests`}</b>Have a look and write back.</span><Icon name="next" /></Link>}
      {tasks.length > 0 && (
        <section className="card tasks">
          <header><div><h2>Still to do</h2><p>The site shows placeholder text here until you fill it in.</p></div></header>
          <ul>{tasks.map((t) => <li key={t.slug}><Link href={`/admin/${t.slug}`}><i aria-hidden="true" /><span>{t.text}</span><Icon name="next" size={20} /></Link></li>)}</ul>
        </section>
      )}
      <h2 className="sub">What do you want to change?</h2>
      <div className="tiles">
        {sitePages.map((p) => <Link key={p.slug} href={`/admin/${p.slug}`} className="tile"><Icon name={p.slug} size={26} /><b>{p.title}</b><span>{p.about}</span></Link>)}
      </div>
      <div className="more">
        <Link href="/admin/bookings"><Icon name="bookings" />Bookings<Icon name="next" size={20} /></Link>
        {otherPages.filter((p) => p.slug !== 'people' || me.role === 'owner').map((p) => <Link key={p.slug} href={`/admin/${p.slug}`}><Icon name={p.slug} />{p.title}<Icon name="next" size={20} /></Link>)}
        <button type="button" className="link" onClick={async () => { await api('POST', 'logout').catch(() => {}); location.href = '/admin/login'; }}>Sign out</button>
      </div>
    </>
  );
}
