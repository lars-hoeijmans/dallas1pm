'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Content } from '@/lib/content';
import type { BookingRow, Version } from '@/lib/server/store';
import { api, say } from './api';
import { Dialog } from './Dialog';
import { Card } from './fields';
import { Icon } from './Icon';
import { nameOfKey } from './pages';
import { useAdmin } from './store';

const when = (at: string) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
/** Dates are shown in the reader's own time zone, which the server does not know. */
const When = ({ at }: { at: string }) => <time dateTime={at} suppressHydrationWarning>{when(at)}</time>;

function useAct() {
  const { toast } = useAdmin();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return { busy, async act(work: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try { await work(); if (done) toast(done); router.refresh(); return true; } catch (e) { toast(say(e), { bad: true }); return false; } finally { setBusy(false); }
  } };
}

export function Bookings({ rows }: { rows: BookingRow[] }) {
  const { act, busy } = useAct();
  const [open, setOpen] = useState<string | null>(null);
  const [gone, setGone] = useState<BookingRow | null>(null);
  const show = (b: BookingRow) => { setOpen(open === b.id ? null : b.id); if (b.unread) act(() => api('PATCH', `bookings/${b.id}`, { unread: false })); };
  if (!rows.length) return <div className="card none"><Icon name="bookings" size={40} /><h2>No requests yet</h2><p>When someone fills in the booking form on the site, it shows up here.</p></div>;
  return (
    <>
      <ul className="inbox">
        {rows.map(({ data: d, ...b }) => (
          <li key={b.id} className={`${b.unread ? 'new' : ''} ${open === b.id ? 'open' : ''}`}>
            <button type="button" className="inbox-top" aria-expanded={open === b.id} onClick={() => show({ data: d, ...b })}>
              <i aria-label={b.unread ? 'New' : undefined} />
              <span><b>{d.venue || d.name}{d.city && `, ${d.city}`}</b><small>{d.date || 'No date yet'}{d.kind && ` · ${d.kind}`}</small></span>
              <When at={b.at} />
            </button>
            {open === b.id && (
              <div className="inbox-more">
                <dl><dt>Name</dt><dd>{d.name}</dd><dt>Email</dt><dd><a href={`mailto:${d.email}`}>{d.email}</a></dd>{d.phone && <><dt>Phone</dt><dd><a href={`tel:${d.phone.replace(/[^\d+]/g, '')}`}>{d.phone}</a></dd></>}</dl>
                <div className="row wrap">
                  <a className="btn red" href={`mailto:${encodeURIComponent(d.email)}?subject=${encodeURIComponent(`Dallas 1pm${d.date ? `, ${d.date}` : ''}`)}&body=${encodeURIComponent(`Hi ${d.name},\n\n`)}`}>Write back</a>
                  <button type="button" className="btn quiet" disabled={busy} onClick={() => { setOpen(null); act(() => api('PATCH', `bookings/${b.id}`, { unread: true })); }}>Mark as new</button>
                  <button type="button" className="btn quiet" onClick={() => setGone({ data: d, ...b })}>Delete</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <Dialog open={gone !== null} onClose={() => setGone(null)} title="Delete this request?">
        <p>The request from {gone?.data.name} is gone for good.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setGone(null)}>Keep it</button><button type="button" className="btn red" disabled={busy} onClick={async () => { if (await act(() => api('DELETE', `bookings/${gone!.id}`), 'Request deleted.')) setGone(null); }}>Delete</button></div>
      </Dialog>
    </>
  );
}

export function History({ rows }: { rows: Version[] }) {
  const { adopt, dirty, toast } = useAdmin();
  const [back, setBack] = useState<Version | null>(null);
  const [busy, setBusy] = useState(false);
  const restore = async () => {
    setBusy(true);
    try { const now = await api<{ id: number; content: Content }>('POST', 'restore', { id: back!.id }); adopt(now.content, now.id); setBack(null); toast('Done. The site is back to that version.'); } catch (e) { toast(say(e), { bad: true }); }
    setBusy(false);
  };
  const list = [...rows, { id: 0, changed: [], author: '', at: '' }];
  return (
    <Card>
      <ol className="history">
        {list.map((v, i) => (
          <li key={v.id}>
            <div><b>{v.id ? <When at={v.at} /> : 'The first version of the site'}</b>{v.id > 0 && <span>{v.author} changed {v.changed.length > 7 ? 'the whole site' : v.changed.map(nameOfKey).join(', ')}</span>}</div>
            {i === 0 ? <em>On the site now</em> : <button type="button" className="btn quiet" onClick={() => setBack(v)}>Go back to this</button>}
          </li>
        ))}
      </ol>
      <Dialog open={back !== null} onClose={() => setBack(null)} title="Go back to this version?">
        <p>The whole site goes back to how it was {back?.id ? <>on <When at={back.at} /></> : 'at the start'}. What is there now stays in this list, so you can undo this too.{dirty.length > 0 && <b> Your unpublished changes are dropped.</b>}</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setBack(null)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={restore}>Go back</button></div>
      </Dialog>
    </Card>
  );
}

type Person = { id: string; name: string; email: string; role: 'owner' | 'editor' };
type Invite = { email: string; name: string; at: string };
const roles = { owner: 'Can change everything and manage people', editor: 'Can change everything on the site' };

export function People({ people, invites }: { people: Person[]; invites: Invite[] }) {
  const { me, toast } = useAdmin();
  const { act, busy } = useAct();
  const [form, setForm] = useState({ name: '', email: '', role: 'editor' });
  const [link, setLink] = useState<{ url: string; name: string; reset: boolean } | null>(null);
  const [gone, setGone] = useState<Person | null>(null);
  const share = async (path: string, body: unknown, name: string, reset: boolean) => act(async () => { const r = await api<{ path: string }>('POST', path, body); setLink({ url: location.origin + r.path, name, reset }); });
  const text = link && (link.reset ? `Hi ${link.name}, choose a new password for the Dallas 1pm site here: ${link.url}` : `Hi ${link.name}, here is your access to the Dallas 1pm site. Choose a password and you are in: ${link.url}`);
  return (
    <>
      <Card title="Who can sign in">
        <ul className="people">
          {people.map((p) => (
            <li key={p.id}>
              <div><b>{p.name}{p.id === me.id && ' (you)'}</b><span>{p.email}</span></div>
              <label className="pick"><span className="hide">Role of {p.name}</span><select value={p.role} disabled={busy} onChange={(e) => act(() => api('PATCH', `people/${p.id}`, { role: e.target.value }), 'Role changed.')}><option value="editor">Editor</option><option value="owner">Owner</option></select></label>
              {p.id !== me.id && <><button type="button" className="btn quiet" disabled={busy} onClick={() => share(`reset/${p.id}`, {}, p.name, true)}>New password</button><button type="button" className="icon" onClick={() => setGone(p)} aria-label={`Remove ${p.name}`}><Icon name="bin" /></button></>}
            </li>
          ))}
          {invites.map((v) => (
            <li key={v.email} className="wait"><div><b>{v.name}</b><span>Invited, has not signed in yet</span></div><button type="button" className="btn quiet" disabled={busy} onClick={() => act(() => api('DELETE', 'invites', { email: v.email }), 'Invitation withdrawn.')}>Withdraw</button></li>
          ))}
        </ul>
      </Card>
      <Card title="Add someone" about="You get a link to send them, for example on WhatsApp. They choose their own password.">
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await share('people', form, form.name.trim(), false)) setForm({ name: '', email: '', role: 'editor' }); }}>
          <div className="two-up">
            <div className="field"><label htmlFor="pn">Name</label><input id="pn" required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="pe">Email address</label><input id="pe" type="email" required maxLength={200} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          </div>
          <div className="choice tall" role="group" aria-label="Role">{(['editor', 'owner'] as const).map((r) => <button key={r} type="button" aria-pressed={form.role === r} onClick={() => setForm({ ...form, role: r })}><b>{r === 'owner' ? 'Owner' : 'Editor'}</b><small>{roles[r]}</small></button>)}</div>
          <button className="btn red" disabled={busy}>Make the link</button>
        </form>
      </Card>
      <Dialog open={link !== null} onClose={() => setLink(null)} title={`Send this to ${link?.name ?? ''}`}>
        <p>The link works once, for seven days. Only send it to {link?.name}: whoever opens it gets in.</p>
        <input className="copy" readOnly value={link?.url ?? ''} aria-label="Link" onFocus={(e) => e.target.select()} />
        <div className="row end wrap"><a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text ?? '')}`}>Send on WhatsApp</a><button type="button" className="btn red" onClick={async () => { try { await navigator.clipboard.writeText(link!.url); toast('Link copied.'); } catch { toast('Copying did not work. Select the link and copy it yourself.', { bad: true }); } }}>Copy the link</button></div>
      </Dialog>
      <Dialog open={gone !== null} onClose={() => setGone(null)} title={`Remove ${gone?.name ?? ''}?`}>
        <p>They are signed out right away and can no longer get in. What they changed on the site stays.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setGone(null)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={async () => { if (await act(() => api('DELETE', `people/${gone!.id}`), `${gone!.name} no longer has access.`)) setGone(null); }}>Remove</button></div>
      </Dialog>
    </>
  );
}

export function Account() {
  const { me } = useAdmin();
  const { act, busy } = useAct();
  const [name, setName] = useState(me.name);
  const [pass, setPass] = useState({ current: '', password: '' });
  return (
    <>
      <Card title="Your name" about="Shown in History next to what you changed.">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); act(() => api('PATCH', 'account', { name }), 'Saved.'); }}>
          <div className="field"><label htmlFor="an">Name</label><input id="an" required maxLength={60} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <button className="btn" disabled={busy || name.trim() === me.name}>Save</button>
        </form>
      </Card>
      <Card title="Password">
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api('POST', 'password', pass), 'Password changed. Other devices are signed out.')) setPass({ current: '', password: '' }); }}>
          <input type="email" autoComplete="username" value={me.email} readOnly hidden />
          <div className="field"><label htmlFor="ac">Current password</label><input id="ac" type="password" required autoComplete="current-password" value={pass.current} onChange={(e) => setPass({ ...pass, current: e.target.value })} /></div>
          <div className="field"><label htmlFor="ap">New password</label><input id="ap" type="password" required minLength={10} autoComplete="new-password" value={pass.password} onChange={(e) => setPass({ ...pass, password: e.target.value })} /><small>At least 10 characters. A few random words work well.</small></div>
          <button className="btn" disabled={busy}>Change password</button>
        </form>
      </Card>
      <Card title="Lost a phone or laptop?" about="Sign out everywhere except here."><button type="button" className="btn" disabled={busy} onClick={() => act(() => api('POST', 'signout-others'), 'Every other device is signed out.')}>Sign out other devices</button></Card>
    </>
  );
}
