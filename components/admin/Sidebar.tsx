'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { Go } from './Go';
import { Icon, type IconName } from './Icon';
import { changedPages, foldCookie, groupOf, groups, roleNames, type Group, type PageInfo } from './pages';
import { useAdmin } from './store';

const initials = (name: string) => name.trim().split(/\s+/).filter((_, i, all) => i === 0 || i === all.length - 1).map((w) => w[0]).join('').toUpperCase();

/** The menu: the name on top and who you are at the bottom stay in place, only what is in between can scroll. */
export default function Sidebar({ slug, folded, open, onClose }: { slug: string; folded: string[]; open: boolean; onClose: () => void }) {
  const { me, data, draft, live, dirty } = useAdmin();
  const admin = me.role === 'admin';
  const here = groupOf(slug);
  const [shut, setShut] = useState(() => folded.filter((g) => g !== here));
  // Arriving at a page unfolds the part it is in. After that it can be folded again.
  useEffect(() => { if (here) setShut((all) => all.filter((g) => g !== here)); }, [slug, here]);
  const fold = (g: Group) => {
    const next = shut.includes(g) ? shut.filter((x) => x !== g) : [...shut, g];
    setShut(next);
    document.cookie = `${foldCookie}=${next.join('.')};path=/;max-age=31536000;samesite=lax`;
  };
  const changed: PageInfo[] = changedPages(draft, live, dirty);
  const unread = admin ? data.gigs.filter((r) => r.unread).length : 0;
  const signOut = async () => { await api('POST', 'logout').catch(() => {}); location.href = '/admin/login'; };

  const item = (s: IconName | '', title: string, icon: IconName, more?: ReactNode) => (
    <Go key={s} href={`/admin${s && `/${s}`}`} className={slug === s ? 'on' : ''} aria-current={slug === s ? 'page' : undefined} onClick={onClose}><Icon name={icon} size={20} /><span>{title}</span>{more}</Go>
  );
  const dot = <i className="dot" role="img" aria-label="Not on the site yet" title="Not on the site yet" />;

  return (
    <aside className={`side ${open ? 'open' : ''}`} id="menu">
      <div className="side-top">
        <Go href="/admin" onClick={onClose}><img src="/images/wordmark.webp" alt="Dallas 1pm, dashboard" width={128} /></Go>
        <button type="button" className="icon phone-only" onClick={onClose} aria-label="Close menu"><Icon name="close" /></button>
      </div>
      <nav aria-label="Admin">
        {item('', 'Dashboard', 'dashboard')}
        {item('gigs', 'Gigs', 'gigs', unread > 0 && <b className="badge" aria-label={`${unread} new`}>{unread}</b>)}
        {item('statistics', 'Statistics', 'statistics')}
        {admin && (Object.keys(groups) as Group[]).map((g) => {
          const closed = shut.includes(g);
          return (
            <div key={g} className={`fold-group ${closed ? 'shut' : ''} ${here === g ? 'here' : ''}`}>
              <button type="button" aria-expanded={!closed} aria-controls={`menu-${g}`} onClick={() => fold(g)}><span>{groups[g].title}</span>{closed && g === 'site' && changed.length > 0 && dot}<Icon name="down" size={18} /></button>
              <div id={`menu-${g}`}><div>{groups[g].pages.map((p) => item(p.slug, p.title, p.slug, changed.some((c) => c.slug === p.slug) && dot))}</div></div>
            </div>
          );
        })}
      </nav>
      <div className="side-foot">
        <a href="/admin/live" target="_blank" rel="noreferrer"><Icon name="out" size={20} /><span>View the site</span></a>
        <div>
          <Go href="/admin/account" className={slug === 'account' ? 'on' : ''} aria-current={slug === 'account' ? 'page' : undefined} onClick={onClose} title="My account"><i aria-hidden="true">{initials(me.name)}</i><span><b>{me.name}</b><small>{roleNames[me.role]}</small></span></Go>
          <button type="button" className="icon" onClick={signOut} aria-label="Sign out" title="Sign out"><Icon name="leave" size={20} /></button>
        </div>
      </div>
    </aside>
  );
}
