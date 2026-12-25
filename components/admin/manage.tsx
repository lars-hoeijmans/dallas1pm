'use client';

import { useState } from 'react';
import type { Content } from '@/lib/content';
import type { Invite, Person } from '@/lib/server/panel';
import type { Version } from '@/lib/server/store';
import { api, say } from './api';
import { Dialog } from './Dialog';
import { Card } from './fields';
import { Icon } from './Icon';
import { nameOfKey } from './pages';
import { useAdmin } from './store';

const when = (at: string) => new Date(at).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
/** Dates are shown in the reader's own time zone, which the server does not know. */
export const When = ({ at }: { at: string }) => <time dateTime={at} suppressHydrationWarning>{when(at)}</time>;

export function useAct() {
  const { toast, reload } = useAdmin();
  const [busy, setBusy] = useState(false);
  return { busy, async act(work: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try { await work(); if (done) toast(done); reload(); return true; } catch (e) { toast(say(e), { bad: true }); return false; } finally { setBusy(false); }
  } };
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

const roles = { admin: 'Changes the site, plans the gigs and manages people', member: 'Sees the gigs and the statistics, and has their own account' };
const called = { admin: 'Admin', member: 'Band member' };

export function People({ people, invites }: { people: Person[]; invites: Invite[] }) {
  const { me, toast } = useAdmin();
  const { act, busy } = useAct();
  const [form, setForm] = useState({ name: '', email: '', role: 'member' });
  const [link, setLink] = useState<{ url: string; name: string; reset: boolean } | null>(null);
  const [gone, setGone] = useState<Person | null>(null);
  const share = async (path: string, body: unknown, name: string, reset: boolean) => act(async () => { const r = await api<{ path: string }>('POST', path, body); setLink({ url: location.origin + r.path, name, reset }); });
  const text = link && (link.reset ? `Hi ${link.name}, choose a new password for the Dallas 1pm site here: ${link.url}` : `Hi ${link.name}, here is your access to the Dallas 1pm site. Choose a password and you are in: ${link.url}`);
  return (
    <>
      <Card title="Who can sign in" about="You cannot change your own role, so there is always an admin left.">
        <ul className="people">
          {people.map((p) => (
            <li key={p.id}>
              <div><b>{p.name}{p.id === me.id && ' (you)'}</b><span>{p.email}</span></div>
              {p.id === me.id ? <span className="role">{called[p.role]}</span> : <label className="pick"><span className="hide">Role of {p.name}</span><select value={p.role} disabled={busy} onChange={(e) => act(() => api('PATCH', `people/${p.id}`, { role: e.target.value }), `${p.name} is now ${e.target.value === 'admin' ? 'an admin' : 'a band member'}.`)}><option value="member">Band member</option><option value="admin">Admin</option></select></label>}
              {p.id !== me.id && <><button type="button" className="btn quiet" disabled={busy} onClick={() => share(`reset/${p.id}`, {}, p.name, true)}>New password</button><button type="button" className="icon" onClick={() => setGone(p)} aria-label={`Remove ${p.name}`}><Icon name="bin" /></button></>}
            </li>
          ))}
          {invites.map((v) => (
            <li key={v.email} className="wait"><div><b>{v.name}</b><span>Invited, has not signed in yet</span></div><button type="button" className="btn quiet" disabled={busy} onClick={() => act(() => api('DELETE', 'invites', { email: v.email }), 'Invitation withdrawn.')}>Withdraw</button></li>
          ))}
        </ul>
      </Card>
      <Card title="Add someone" about="You get a link to send them, for example on WhatsApp. They choose their own password.">
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); if (await share('people', form, form.name.trim(), false)) setForm({ name: '', email: '', role: 'member' }); }}>
          <div className="two-up">
            <div className="field"><label htmlFor="pn">Name</label><input id="pn" required maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="pe">Email address</label><input id="pe" type="email" required maxLength={200} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          </div>
          <div className="choice tall" role="group" aria-label="Role">{(['member', 'admin'] as const).map((r) => <button key={r} type="button" aria-pressed={form.role === r} onClick={() => setForm({ ...form, role: r })}><b>{called[r]}</b><small>{roles[r]}</small></button>)}</div>
          <button className="btn red" disabled={busy}>Make the link</button>
        </form>
      </Card>
      <Dialog open={link !== null} onClose={() => setLink(null)} title={`Send this to ${link?.name ?? ''}`}>
        <p>The link works once, for seven days. Only send it to {link?.name}: whoever opens it gets in.</p>
        <input className="copy" readOnly value={link?.url ?? ''} aria-label="Link" onFocus={(e) => e.target.select()} />
        <div className="row end wrap"><a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text ?? '')}`}>Send on WhatsApp</a><button type="button" className="btn red" onClick={async () => { try { await navigator.clipboard.writeText(link!.url); toast('Link copied.'); } catch { toast('Copying did not work. Select the link and copy it yourself.', { bad: true }); } }}>Copy the link</button></div>
      </Dialog>
      <Dialog open={gone !== null} onClose={() => setGone(null)} title={`Remove ${gone?.name ?? ''}?`}>
        <p>They are signed out right away and can no longer get in. What they changed on the site stays. If they use the calendar link, make a new one under Email & calendars.</p>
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
      <Card title="Your name" about={me.role === 'admin' ? 'Shown in History next to what you changed.' : 'How the others see you in here.'}>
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
