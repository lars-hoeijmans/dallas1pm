'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { Go } from './Go';
import { Icon } from './Icon';
import { changedPages, pageOf, sitePages } from './pages';
import Sidebar from './Sidebar';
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

export default function Shell({ folded }: { folded: string[] }) {
  const { me, data, reload, draft, live, dirty, publish, discard, publishing } = useAdmin();
  const changed = changedPages(draft, live, dirty);
  const path = usePathname();
  const slug = path.split('/')[2] ?? '';
  const admin = me.role === 'admin';
  const page = admin ? sitePages.find((p) => p.slug === slug) : undefined;
  const unread = admin ? data.gigs.filter((r) => r.unread).length : 0;
  const [roomy, setRoomy] = useState(false);
  const [peek, setPeek] = useState(false);
  // On a phone the menu slides in from the side.
  const [menu, setMenu] = useState(false);
  const burger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const m = matchMedia('(min-width: 1240px)');
    const fit = () => setRoomy(m.matches);
    fit();
    m.addEventListener('change', fit);
    return () => m.removeEventListener('change', fit);
  }, []);
  useEffect(() => { setPeek(false); setMenu(false); document.querySelector('.content')?.scrollTo(0, 0); window.scrollTo(0, 0); }, [path]);
  useEffect(() => {
    const title = pageOf(slug)?.title;
    document.title = `${slug && title ? `${title} · ` : ''}Dallas 1pm admin`;
    reload(15_000);
  }, [slug, reload]);
  // Looks for new shows in the calendars every now and then. If it fails, the calendars page tells.
  const looking = useRef(false);
  useEffect(() => {
    const a = data.admin;
    if (!a?.google || a.script || !a.look.watch.length || looking.current || Date.now() - Date.parse(a.look.at || '1970-01-01') < 15 * 60_000) return;
    looking.current = true;
    api('POST', 'look').catch(() => {}).then(() => reload()).finally(() => { looking.current = false; });
  }, [data, reload]);
  // The preview starts early, once the panel itself is up, so it is there when an editor opens.
  const [warm, setWarm] = useState(false);
  useEffect(() => { if (!admin) return; const t = setTimeout(() => setWarm(true), 1200); return () => clearTimeout(t); }, [admin]);
  useEffect(() => {
    if (!peek) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPeek(false); };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [peek]);

  useEffect(() => {
    if (!menu) return;
    const button = burger.current;
    document.querySelector<HTMLElement>('.side .icon')?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    const wide = matchMedia('(min-width: 900px)');
    const grow = () => { if (wide.matches) setMenu(false); };
    addEventListener('keydown', esc);
    wide.addEventListener('change', grow);
    document.documentElement.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); wide.removeEventListener('change', grow); document.documentElement.style.overflow = ''; button?.focus({ preventScroll: true }); };
  }, [menu]);

  return (
    <div className={`shell ${page ? 'editing' : ''}`}>
      <Sidebar slug={slug} folded={folded} open={menu} onClose={() => setMenu(false)} />
      {menu && <div className="side-veil" onClick={() => setMenu(false)} />}
      <div className="content" inert={menu}>
        <header className="topbar">
          <button ref={burger} type="button" className="icon" onClick={() => setMenu(true)} aria-label={unread ? `Menu, ${unread} new gig requests` : 'Menu'} aria-expanded={menu} aria-controls="menu"><Icon name="menu" size={24} />{unread > 0 && <b />}</button>
          <Go href="/admin"><img src="/images/wordmark.webp" alt="Dallas 1pm, dashboard" width={92} /></Go>
        </header>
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
