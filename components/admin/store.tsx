'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { readContent, sectionKeys, type Content, type SectionKey } from '@/lib/content';
import type { PanelData } from '@/lib/server/panel';
import { ApiError, api, say } from './api';
import { Dialog } from './Dialog';
import type { Storage } from './upload';

type Toast = { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void } };
type Saved = { base: number; changes: Partial<Content> };

type Admin = {
  me: PanelData['me'];
  /** What the server last told us. Shown at once; `reload` brings it up to date in the background. */
  data: PanelData;
  reload: (olderThan?: number) => Promise<void>;
  storage: Storage;
  /** Goes up when the draft is replaced as a whole, so the fields start again. */
  epoch: number;
  live: Content;
  draft: Content;
  dirty: SectionKey[];
  publishing: boolean;
  set: <K extends SectionKey>(key: K, value: Content[K] | ((old: Content[K]) => Content[K])) => void;
  publish: () => void;
  discard: () => void;
  adopt: (content: Content, id: number) => void;
  toast: (text: string, more?: Omit<Toast, 'id' | 'text'>) => void;
};

const Ctx = createContext<Admin | null>(null);
export const useAdmin = () => useContext(Ctx)!;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Holds what is live and what you are working on, on every page of the panel. */
export function AdminProvider({ first, storage, children }: { first: PanelData; storage: Storage; children: ReactNode }) {
  const [data, setData] = useState(first);
  const { me } = data;
  const { content: live, version: id } = first;
  const editing = me.role === 'admin';
  const [base, setBase] = useState({ content: live, id });
  const [draft, setDraft] = useState(live);
  const [epoch, setEpoch] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [clash, setClash] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const latest = useRef({ base, draft });
  latest.current = { base, draft };
  const key = `d1pm-draft-${me.id}`;
  const loaded = useRef(false);

  const dirty = useMemo(() => (editing ? sectionKeys.filter((k) => !same(draft[k], base.content[k])) : []), [draft, base, editing]);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const toast = useCallback<Admin['toast']>((text, more) => {
    const t = { id: Date.now() + Math.random(), text, ...more };
    setToasts((all) => [...all.slice(-2), t]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== t.id)), more?.bad || more?.action?.label === 'Undo' ? 9000 : 5000);
  }, []);

  const asked = useRef({ n: 0, at: Date.now() });
  const reload = useCallback(async (olderThan = 0) => {
    if (Date.now() - asked.current.at < olderThan) return;
    const n = ++asked.current.n;
    asked.current.at = Date.now();
    try {
      const now = await api<PanelData>('GET', 'panel');
      if (n === asked.current.n) setData(now);
    } catch (e) { if (e instanceof ApiError && e.status === 401 && !dirtyRef.current.length) location.href = '/admin/login'; }
  }, []);
  // Others work here too, so coming back to the panel brings in what they did.
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') reload(10_000); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);

  // Unpublished work survives a closed tab or a phone that reloads the page.
  useEffect(() => {
    if (!editing) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Saved | null;
      if (saved?.changes) {
        const read = readContent(saved.changes);
        const keys = sectionKeys.filter((k) => k in saved.changes && !same(read[k], live[k]));
        if (keys.length) {
          setDraft((d) => ({ ...d, ...Object.fromEntries(keys.map((k) => [k, read[k]])) }));
          setEpoch((n) => n + 1);
          setBase((b) => ({ ...b, id: Math.min(saved.base, b.id) }));
          toast('Your unpublished changes from last time are still here.');
        }
      }
    } catch { /* A damaged draft is dropped. */ }
    loaded.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loaded.current) return;
    const timer = setTimeout(() => {
      try {
        if (dirty.length) localStorage.setItem(key, JSON.stringify({ base: base.id, changes: Object.fromEntries(dirty.map((k) => [k, draft[k]])) } satisfies { base: number; changes: object }));
        else localStorage.removeItem(key);
      } catch { /* Private browsing: the draft just is not kept. */ }
    }, 300);
    return () => clearTimeout(timer);
  }, [draft, dirty, base.id, key]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirtyRef.current.length) e.preventDefault(); };
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, []);

  const set = useCallback<Admin['set']>((k, value) => setDraft((d) => ({ ...d, [k]: typeof value === 'function' ? (value as (old: Content[typeof k]) => Content[typeof k])(d[k]) : value })), []);

  const adopt = useCallback((content: Content, newId: number) => { setBase({ content, id: newId }); setDraft(content); setEpoch((n) => n + 1); reload(); }, [reload]);

  async function send(force: boolean) {
    const was = latest.current;
    const keys = dirtyRef.current;
    if (!keys.length || publishing) return;
    setPublishing(true);
    setClash(null);
    try {
      const made = await api<{ id: number; content: Content }>('PUT', 'content', { base: was.base.id, force, changes: Object.fromEntries(keys.map((k) => [k, was.draft[k]])) });
      // Anything typed while this was on its way stays in the draft.
      setDraft((d) => Object.fromEntries(sectionKeys.map((k) => [k, same(d[k], was.draft[k]) ? made.content[k] : d[k]])) as Content);
      setBase(made);
      toast('Published. The site is up to date.', { action: { label: 'View site', run: () => window.open('/admin/live', '_blank') } });
      reload();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setClash(e.message);
      else if (e instanceof ApiError && e.status === 401) toast(`${e.message} Your changes are kept.`, { bad: true, action: { label: 'Sign in', run: () => { dirtyRef.current = []; location.href = '/admin/login'; } } });
      else toast(say(e), { bad: true });
    }
    setPublishing(false);
  }

  async function takeTheirs() {
    try { const now = await api<{ id: number; content: Content }>('GET', 'content'); setClash(null); adopt(now.content, now.id); } catch (e) { toast(say(e), { bad: true }); }
  }

  const value: Admin = { me, data, reload, storage, epoch, live: base.content, draft, dirty, publishing, set, publish: () => send(false), discard: () => setAsking(true), adopt, toast };
  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={clash !== null} onClose={() => setClash(null)} title="Someone was here before you">
        <p>{clash} If you publish yours, it replaces theirs on that page. You can always go back in History.</p>
        <div className="row end wrap"><button type="button" className="btn" onClick={takeTheirs}>Drop mine, load theirs</button><button type="button" className="btn red" onClick={() => send(true)}>Publish mine</button></div>
      </Dialog>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Drop your changes?">
        <p>Everything you changed since the last publish goes back to how it is on the site now.</p>
        <div className="row end wrap"><button type="button" className="btn" onClick={() => setAsking(false)}>Keep editing</button><button type="button" className="btn red" onClick={() => { setDraft(base.content); setEpoch((n) => n + 1); setAsking(false); }}>Drop changes</button></div>
      </Dialog>
      <div className="toasts" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`}>
            <span>{t.text}</span>
            {t.action && <button type="button" onClick={() => { t.action!.run(); setToasts((all) => all.filter((x) => x.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
