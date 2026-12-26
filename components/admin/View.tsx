'use client';

import Dashboard from './Dashboard';
import Editor from './editors';
import { Calendars, Gigs, GigsToSee } from './gigs';
import { Account, History, People } from './manage';
import { pageOf } from './pages';
import Statistics from './Statistics';
import { useAdmin } from './store';

/** The page that belongs to an address. The server checks the same rights again for everything that is saved. */
export default function View({ slug }: { slug: string }) {
  const { data: { me, gigs, feed, admin } } = useAdmin();
  const page = pageOf(slug);
  if (!slug || !page || (page.admin && !admin)) return <Dashboard />;
  const body = () => {
    if (slug === 'statistics') return <Statistics />;
    if (slug === 'account') return <Account key={me.name} />;
    if (slug === 'gigs') return admin ? <Gigs rows={gigs} linked={Boolean(admin.google)} notify={admin.notify} fault={admin.fault} late={admin.late} /> : <GigsToSee rows={gigs} feed={feed} />;
    if (slug === 'calendars') return <Calendars key={admin!.notify.join()} {...admin!} feed={feed} />;
    if (slug === 'history') return <History rows={admin!.versions} />;
    if (slug === 'people') return <People people={admin!.people} invites={admin!.invites} mails={Boolean(admin!.google)} />;
    return <Editor slug={slug} />;
  };
  const wide = slug === 'statistics' || slug === 'gigs';
  return <div className={wide ? '' : 'slim'}><header className="head"><div><h1>{page.title}</h1><p>{page.about}</p></div></header>{body()}</div>;
}
