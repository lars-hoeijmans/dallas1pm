'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { Icon, type IconName } from './Icon';
import { changedPages, otherPages, sitePages } from './pages';
import { useAdmin } from './store';

/** The site itself, in a frame, showing the draft as you type. */
function Preview({ at, onClose }: { at?: string; onClose?: () => void }) {
  const { draft } = useAdmin();
  const frame = useRef<HTMLIFrameElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [wide, setWide] = useState(false);
  const [scale, setScale] = useState(0);
  const size = wide ? { w: 1280, h: 760 } : { w: 390, h: 780 };

  useEffect(() => {
    const hear = (e: MessageEvent) => { if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data === 'preview-ready') setReady(true); };
    addEventListener('message', hear);
    return () => removeEventListener('message', hear);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => frame.current?.contentWindow?.postMessage({ content: draft }, location.origin), 200);
    return () => clearTimeout(timer);
  }, [draft, ready]);
  useEffect(() => { if (ready && at) { const t = setTimeout(() => frame.current?.contentWindow?.postMessage({ at }, location.origin), 260); return () => clearTimeout(t); } }, [at, ready, wide]);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / size.w, e.contentRect.height / size.h)));
    ro.observe(room.current!);
    return () => ro.disconnect();
  }, [size.w, size.h]);

  return (
    <div className="preview">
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

export default function Shell({ unread, children }: { unread: number; children: ReactNode }) {
  const { me, draft, live, dirty, publish, discard, publishing } = useAdmin();
  const changed = changedPages(draft, live, dirty);
  const path = usePathname();
  const slug = path.split('/')[2] ?? '';
  const page = sitePages.find((p) => p.slug === slug);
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
    if (!peek) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPeek(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [peek]);

  const item = (s: IconName | '', title: string, icon: IconName, more?: ReactNode) => (
    <Link key={s} href={`/admin${s && `/${s}`}`} className={slug === s ? 'on' : ''} aria-current={slug === s ? 'page' : undefined}><Icon name={icon} /><span>{title}</span>{more}</Link>
  );
  const signOut = async () => { await api('POST', 'logout').catch(() => {}); location.href = '/admin/login'; };

  return (
    <div className={`shell ${slug ? 'deep' : 'top'} ${page ? 'editing' : ''}`}>
      <aside className="side">
        <Link href="/admin" className="brand"><img src="/images/wordmark.webp" alt="Dallas 1pm" width={150} /></Link>
        <nav aria-label="Admin">
          {item('', 'Overview', 'overview')}
          {item('bookings', 'Bookings', 'bookings', unread > 0 && <b className="badge" aria-label={`${unread} new`}>{unread}</b>)}
          <h2>The site</h2>
          {sitePages.map((p) => item(p.slug, p.title, p.slug, changed.includes(p) && <i className="dot" title="Not on the site yet" />))}
          <h2>Behind the scenes</h2>
          {otherPages.filter((p) => p.slug !== 'people' || me.role === 'owner').map((p) => item(p.slug, p.title, p.slug))}
        </nav>
        <div className="foot"><span>{me.name}</span><button type="button" className="link" onClick={signOut}>Sign out</button></div>
      </aside>
      <div className="content">
        {slug && <Link href="/admin" className="crumb"><Icon name="back" size={20} />Overview</Link>}
        <main>{children}</main>
      </div>
      {page && roomy && <Preview at={page.at} />}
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
