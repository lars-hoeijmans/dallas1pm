'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { Go } from './Go';
import { Icon, type IconName } from './Icon';
import { changedPages, otherPages, pageOf, sitePages } from './pages';
import { useAdmin } from './store';
import View from './View';

/** The site itself, in a frame, showing the draft as you type. */
function Preview({ at, hidden, onClose }: { at?: string; hidden?: boolean; onClose?: () => void }) {
  const { draft } = useAdmin();
  const frame = useRef<HTMLIFrameElement>(null);
  const room = useRef<HTMLDivElement>(null);
  // Counts, because a frame that starts again has to get the draft again.
  const [ready, setReady] = useState(0);
  const sent = useRef(0);
  const [wide, setWide] = useState(false);
  const [scale, setScale] = useState(0);
  const size = wide ? { w: 1280, h: 760 } : { w: 390, h: 780 };

  useEffect(() => {
    const hear = (e: MessageEvent) => { if (e.origin === location.origin && e.data === 'preview-ready') setReady((n) => n + 1); };
    addEventListener('message', hear);
    return () => removeEventListener('message', hear);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => frame.current?.contentWindow?.postMessage({ content: draft }, location.origin), sent.current === ready ? 150 : 0);
    sent.current = ready;
    return () => clearTimeout(timer);
  }, [draft, ready]);
  useEffect(() => { if (ready && at && !hidden) { const t = setTimeout(() => frame.current?.contentWindow?.postMessage({ at }, location.origin), 60); return () => clearTimeout(t); } }, [at, ready, wide, hidden]);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => e.contentRect.width && setScale(Math.min(1, e.contentRect.width / size.w, e.contentRect.height / size.h)));
    ro.observe(room.current!);
    return () => ro.disconnect();
  }, [size.w, size.h]);

  return (
    <div className="preview" hidden={hidden}>
      <header>
        <span>Preview</span>
        <div className="choice small" role="group" aria-label="Preview size">
          <button type="button" aria-pressed={!wide} onClick={() => setWide(false)}><Icon name="phone" size={18} />Phone</button>
          <button type="button" aria-pressed={wide} onClick={() => setWide(true)}><Icon name="screen" size={18} />Computer</button>
        </div>
        {onClose && <button type="button" className="icon" onClick={onClose} aria-label="Close preview"><Icon name="close" /></button>}
      </header>
      <div className="room" ref={room}>
        <div className="screen" style={{ width: size.w * scale, height: size.h * scale }}>
          <iframe ref={frame} src="/admin/preview" title="Preview of the site" style={{ width: size.w, height: size.h, transform: `scale(${scale})` }} />
        </div>
      </div>
    </div>
  );
}

export default function Shell() {
  const { me, data, reload, draft, live, dirty, publish, discard, publishing } = useAdmin();
  const changed = changedPages(draft, live, dirty);
  const path = usePathname();
  const slug = path.split('/')[2] ?? '';
  const admin = me.role === 'admin';
  const page = admin ? sitePages.find((p) => p.slug === slug) : undefined;
  const unread = admin ? data.gigs.filter((r) => r.unread).length : 0;
  const [roomy, setRoomy] = useState(false);
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    const m = matchMedia('(min-width: 1240px)');
    const fit = () => setRoomy(m.matches);
    fit();
    m.addEventListener('change', fit);
    return () => m.removeEventListener('change', fit);
  }, []);
  useEffect(() => { setPeek(false); document.querySelector('.content')?.scrollTo(0, 0); window.scrollTo(0, 0); }, [path]);
  useEffect(() => {
    const title = pageOf(slug)?.title;
    document.title = `${slug && title ? `${title} · ` : ''}Dallas 1pm admin`;
    reload(15_000);
  }, [slug, reload]);
  // The preview starts early, once the panel itself is up, so it is there when an editor opens.
  const [warm, setWarm] = useState(false);
  useEffect(() => { if (!admin) return; const t = setTimeout(() => setWarm(true), 1200); return () => clearTimeout(t); }, [admin]);
  useEffect(() => {
    if (!peek) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPeek(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [peek]);

  const item = (s: IconName | '', title: string, icon: IconName, more?: ReactNode) => (
    <Go key={s} href={`/admin${s && `/${s}`}`} className={slug === s ? 'on' : ''} aria-current={slug === s ? 'page' : undefined}><Icon name={icon} /><span>{title}</span>{more}</Go>
  );
  const signOut = async () => { await api('POST', 'logout').catch(() => {}); location.href = '/admin/login'; };

  return (
    <div className={`shell ${slug ? 'deep' : 'top'} ${page ? 'editing' : ''}`}>
      <aside className="side">
        <Go href="/admin" className="brand"><img src="/images/wordmark.webp" alt="Dallas 1pm" width={150} /></Go>
        <nav aria-label="Admin">
          {item('', 'Overview', 'overview')}
          {item('gigs', 'Gigs', 'gigs', unread > 0 && <b className="badge" aria-label={`${unread} new`}>{unread}</b>)}
          {item('statistics', 'Statistics', 'statistics')}
          {admin && <h2>The site</h2>}
          {admin && sitePages.map((p) => item(p.slug, p.title, p.slug, changed.includes(p) && <i className="dot" title="Not on the site yet" />))}
          {admin && <h2>Behind the scenes</h2>}
          {otherPages.filter((p) => admin || !p.admin).map((p) => item(p.slug, p.title, p.slug))}
        </nav>
        <div className="foot"><span>{me.name}</span><button type="button" className="link" onClick={signOut}>Sign out</button></div>
      </aside>
      <div className="content">
        {slug && <Go href="/admin" className="crumb"><Icon name="back" size={20} />Overview</Go>}
        <main><View slug={slug} /></main>
      </div>
      {roomy && (page || warm) && <Preview at={page?.at} hidden={!page} />}
      {peek && !roomy && <div className="peek"><Preview at={page?.at} onClose={() => setPeek(false)} /></div>}
      {(dirty.length > 0 || (page && !roomy)) && (
        <div className={`publish ${dirty.length ? 'on' : ''}`}>
          <span className="state">{dirty.length > 0 && <><i aria-hidden="true" /><span>Not on the site yet<small>{changed.map((p) => p.title).join(', ')}</small></span></>}</span>
          {dirty.length > 0 && <button type="button" className="btn quiet" onClick={discard} disabled={publishing}>Undo all</button>}
          {!roomy && <button type="button" className="btn" onClick={() => setPeek(true)}><Icon name="eye" size={20} />Preview</button>}
          {dirty.length > 0 && <button type="button" className="btn red" onClick={publish} disabled={publishing}>{publishing ? 'Publishing…' : 'Publish'}</button>}
        </div>
      )}
    </div>
  );
}
