'use client';

import { useState, type ReactNode } from 'react';
import { dayInWords, emptyGig, isEmail, monthOf, titleOf, today, type Found, type Gig, type GigRow, type Status } from '@/lib/gigs';
import { api } from './api';
import { Dialog } from './Dialog';
import { Card, Text } from './fields';
import { Finds, Looking, useLook } from './finds';
import { Go } from './Go';
import { Icon } from './Icon';
import { useAct, When } from './manage';
import { useAdmin } from './store';

type Synced = { calendar?: boolean; problem?: string };
const words: Record<Status, string> = { new: 'New request', talks: 'In talks', confirmed: 'Confirmed', off: 'Not happening' };

/** New requests, what is coming up (soonest first), and what is over (latest first). */
export function sorted(rows: GigRow[]) {
  const now = today();
  const done = (r: GigRow) => r.status === 'off' || (r.gig.day !== '' && r.gig.day < now);
  const soonest = (a: GigRow, b: GigRow) => (a.gig.day || '9').localeCompare(b.gig.day || '9');
  const known = rows.filter((r) => r.status !== 'new');
  return { fresh: rows.filter((r) => r.status === 'new'), coming: known.filter((r) => !done(r)).sort(soonest), past: known.filter(done).sort((a, b) => soonest(b, a)) };
}

export const Row = ({ row, onOpen }: { row: GigRow; onOpen: () => void }) => {
  const { gig: g, status } = row;
  const [month, day] = g.day ? [monthOf(g.day), Number(g.day.slice(8))] : ['', '?'];
  return (
    <li className={row.unread ? 'new' : ''}>
      <button type="button" className="gig-row" onClick={onOpen}>
        <span className="date" aria-hidden="true"><b>{day}</b>{month && <small>{month}</small>}</span>
        <span><b>{titleOf(g)}</b><small>{dayInWords(g.day, true)}{g.start && `, ${g.start}`}{g.kind && ` · ${g.kind}`}</small>{status === 'new' && <small>Asked by {g.name}, <When at={row.at} /></small>}</span>
        {status !== 'new' && <em className={`tag ${status}`}>{words[status]}</em>}
      </button>
    </li>
  );
};

/** What went wrong with the emails or the shared calendar, and how to put it right. */
export function Troubles({ fault, late }: { fault: string; late: string }) {
  const { act, busy } = useAct();
  return (
    <>
      {fault && <p className="note strong">The last email about a new request did not go out: {fault} <Go href="/admin/calendars">Send a test</Go></p>}
      {late && <p className="note strong">The shared calendar is behind: {late} <button type="button" className="link" disabled={busy} onClick={() => act(async () => { const a = await api<Synced>('POST', 'sync'); if (a.problem) throw new Error(a.problem); }, 'The calendar is up to date.')}>Try again</button></p>}
    </>
  );
}

/** The window a gig opens in. Admins change it there, band members read it. */
export function GigWindow({ open, found, onClose }: { open: GigRow | 'add' | null; /** Adds this one, which was found in a calendar. */ found?: Found; onClose: () => void }) {
  const { data: { gigs, admin } } = useAdmin();
  const row = open === 'add' ? null : open;
  return (
    <Dialog open={open !== null} onClose={onClose} wide={Boolean(admin)} title={row ? titleOf(row.gig) : found ? 'Add this gig' : 'Add a gig'}>
      {open && (admin ? <Form row={row} found={found} rows={gigs} linked={Boolean(admin.google)} onDone={onClose} /> : row && <Facts row={row} />)}
    </Dialog>
  );
}

function Facts({ row: { gig: g, status } }: { row: GigRow }) {
  const facts: [string, ReactNode][] = [
    ['Date', dayInWords(g.day)], ['Time', [g.start, g.end].filter(Boolean).join(' – ')], ['Venue or event', g.venue], ['City', g.city], ['Kind of event', g.kind],
    ['Contact', g.name], ['Phone', g.phone && <a href={`tel:${g.phone.replace(/[^\d+]/g, '')}`}>{g.phone}</a>], ['Email', g.email && <a href={`mailto:${encodeURIComponent(g.email)}`}>{g.email}</a>], ['For the band', g.notes],
  ];
  return <><p><em className={`tag ${status}`}>{words[status]}</em></p><dl className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></>;
}

export function Gigs({ rows, linked, notify, fault, late }: { rows: GigRow[]; linked: boolean; notify: string[]; fault: string; late: string }) {
  const [open, setOpen] = useState<GigRow | 'add' | null>(null);
  const [old, setOld] = useState(false);
  const { data: { admin } } = useAdmin();
  const { look, busy } = useLook();
  const looks = admin && !admin.script && admin.look.watch.length > 0;
  const { fresh, coming, past } = sorted(rows);
  const show = (list: GigRow[]) => <ul className="gigs">{list.map((r) => <Row key={r.id} row={r} onOpen={() => setOpen(r)} />)}</ul>;
  return (
    <>
      <Troubles fault={fault} late={late} />
      {(!linked || !notify.length) && <Go href="/admin/calendars" className="alert calm"><Icon name="calendars" /><span><b>{linked ? 'Nobody gets an email about new requests yet' : 'Emails and the shared calendar are not set up yet'}</b>{linked ? 'Choose who hears about them.' : 'Connect the band’s Gmail to switch them on.'}</span><Icon name="next" /></Go>}
      <section className="gig-part"><h2>New requests</h2>{fresh.length ? show(fresh) : <p className="muted">Nothing new. Requests from the site show up here.</p>}</section>
      <Finds />
      <section className="gig-part"><header><h2>Coming up</h2><div className="row wrap">{linked && (looks ? <button type="button" className="btn quiet" disabled={busy} onClick={look}>{busy ? 'Looking…' : 'Look in calendar'}</button> : <Go href="/admin/calendars" className="btn quiet">Find in calendar</Go>)}<button type="button" className="btn" onClick={() => setOpen('add')}><Icon name="plus" size={20} />Add a gig</button></div></header>{coming.length ? show(coming) : <p className="muted">No gigs planned yet. Got one by phone or email? Add it here too.</p>}</section>
      {past.length > 0 && <section className="gig-part"><header><h2>Played or not happening</h2><button type="button" className="btn quiet" aria-expanded={old} onClick={() => setOld(!old)}>{old ? 'Hide' : `Show ${past.length}`}</button></header>{old && show(past)}</section>}
      <GigWindow open={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** What band members see: the same gigs, to read. */
export function GigsToSee({ rows, feed }: { rows: GigRow[]; feed: string }) {
  const { toast } = useAdmin();
  const [open, setOpen] = useState<GigRow | null>(null);
  const [old, setOld] = useState(false);
  const { fresh, coming, past } = sorted(rows);
  const url = () => `${location.origin}${feed}`;
  const show = (list: GigRow[]) => <ul className="gigs">{list.map((r) => <Row key={r.id} row={{ ...r, unread: false }} onOpen={() => setOpen(r)} />)}</ul>;
  return (
    <>
      <section className="gig-part"><h2>Coming up</h2>{coming.length ? show(coming) : <p className="muted">No gigs planned yet.</p>}</section>
      <section className="gig-part"><h2>New requests</h2>{fresh.length ? show(fresh) : <p className="muted">Nothing new. An admin answers the requests that come in through the site.</p>}</section>
      {past.length > 0 && <section className="gig-part"><header><h2>Played or not happening</h2><button type="button" className="btn quiet" aria-expanded={old} onClick={() => setOld(!old)}>{old ? 'Hide' : `Show ${past.length}`}</button></header>{old && show(past)}</section>}
      <Card title="In your own calendar" about="Confirmed gigs show up there by themselves. It can take a few hours before a change is visible.">
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => { location.href = url().replace(/^https?/, 'webcal'); }}>Add on iPhone or Mac</button>
          <button type="button" className="btn quiet" onClick={async () => { try { await navigator.clipboard.writeText(url()); toast('Link copied.'); } catch { toast('Copying did not work.', { bad: true }); } }}>Copy the link</button>
        </div>
        <small className="below">Do you use Google Calendar? Then ask an admin to share the band’s calendar with you: changes show up faster there. Keep the link within the band.</small>
      </Card>
      <GigWindow open={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Form({ row, found, rows, linked, onDone }: { row: GigRow | null; found?: Found; rows: GigRow[]; linked: boolean; onDone: () => void }) {
  const { act, busy } = useAct();
  const { toast, reload } = useAdmin();
  const [g, setG] = useState<Gig>(row?.gig ?? found?.gig ?? emptyGig);
  const [status, setStatus] = useState<Status>(row?.status ?? 'confirmed');
  const [sure, setSure] = useState(false);
  const set = (k: keyof Gig) => (v: string) => setG((old) => ({ ...old, [k]: v }));
  const field = (k: 'day' | 'start' | 'end', label: string, type: string) => <div className="field"><label htmlFor={`g-${k}`}>{label}</label><input id={`g-${k}`} type={type} value={g[k]} onChange={(e) => set(k)(e.target.value)} /></div>;

  const over = g.day !== '' && g.day < today();
  const clash = g.day && status !== 'off' ? rows.find((r) => r.id !== row?.id && r.gig.day === g.day && (r.status === 'confirmed' || r.status === 'talks')) : undefined;
  const was = row?.status === 'confirmed' && row.gig.day >= today();
  // What saving does, said before it happens.
  const effect = over ? '' : status === 'confirmed'
    ? !was ? `${linked ? 'This puts the gig in the shared calendar, and' : 'After this,'} nobody can request this day on the site.` : ''
    : was ? `This ${linked ? 'takes the gig out of the shared calendar and ' : ''}opens the day again on the site.` : '';

  // The calendar follows in the background. A little later the list tells if that went wrong.
  const tell = (saved: string) => { toast(saved); if (linked) setTimeout(reload, 6000); };
  const save = () => act(async () => {
    await api(row ? 'PATCH' : 'POST', row ? `gigs/${row.id}` : 'gigs', { gig: g, status, later: true, event: found?.id });
    tell(row ? 'Saved.' : 'Gig added.');
    onDone();
  });
  const drop = () => act(async () => { await api('DELETE', `gigs/${row!.id}`, { later: true }); tell('Gig deleted.'); onDone(); });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      {row?.status === 'new' && <p className="muted">Asked by {g.name}, <When at={row.at} /></p>}
      {found && <p className="muted from">“{found.title}” in {found.calendar}. Check if this is right.</p>}
      {found && found.days > 1 && <p className="note">In the calendar this takes {found.days} days. Fill in the day you play: only that one is closed on the site.</p>}
      {g.email && <div className="row wrap contact">
        <a className="btn" href={`mailto:${encodeURIComponent(g.email)}?subject=${encodeURIComponent(`Dallas 1pm${g.day ? `, ${dayInWords(g.day)}` : ''}`)}&body=${encodeURIComponent(`Hi ${g.name},\n\n`)}`}><Icon name="contact" size={20} />Write to {g.name.split(' ')[0] || 'them'}</a>
        {g.phone && <a className="btn" href={`tel:${g.phone.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={20} />{g.phone}</a>}
      </div>}
      <div className="field"><span className="label" id="g-status">How far along is it?</span>
        <div className="choice" role="group" aria-labelledby="g-status">{(['talks', 'confirmed', 'off'] as const).map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{words[s]}</button>)}</div>
      </div>
      <div className="three-up">{field('day', 'Date', 'date')}{field('start', 'Starts', 'time')}{field('end', 'Ends', 'time')}</div>
      {clash && <p className="note">There is already a gig that day: {titleOf(clash.gig)} ({words[clash.status].toLowerCase()}).</p>}
      <div className="two-up"><Text label="Venue or event" value={g.venue} max={120} onChange={set('venue')} /><Text label="City" value={g.city} max={80} onChange={set('city')} /></div>
      <Text label="For the band" value={g.notes} max={1500} rows={3} onChange={set('notes')} hint="Goes along in the calendar: arrival, parking, set times." />
      <Text label="Private note" value={g.own} max={1500} rows={2} onChange={set('own')} hint="Only here in the panel: the fee, what was agreed." />
      <details className="fold" open={!row && !found}><summary>Contact and kind of event</summary>
        <div className="two-up"><Text label="Contact name" value={g.name} max={100} onChange={set('name')} /><Text label="Kind of event" value={g.kind} max={40} onChange={set('kind')} /></div>
        <div className="two-up"><Text label="Email address" type="email" value={g.email} max={200} onChange={set('email')} /><Text label="Phone number" type="tel" value={g.phone} max={40} onChange={set('phone')} /></div>
      </details>
      {effect && <p className="effect">{effect}</p>}
      {sure
        ? <div className="row end wrap"><span className="sure">Delete this gig for good?{was && linked && ' It also leaves the shared calendar.'}</span><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button><button type="button" className="btn red" disabled={busy} onClick={drop}>Delete</button></div>
        : <div className="row end">{row && <button type="button" className="btn quiet" onClick={() => setSure(true)}>Delete</button>}<span className="grow" />{status === 'new' ? <span className="muted">Choose how far along it is to save</span> : <button className="btn red" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>}</div>}
    </form>
  );
}

const split = (text: string) => [...new Set(text.toLowerCase().split(/[\s,;]+/).filter(Boolean))];

export function Calendars({ notify, google, script, feed, fault, late }: { notify: string[]; google: { email: string; calendar: string } | null; script: string; feed: string; fault: string; late: string }) {
  const { act, busy } = useAct();
  const { toast, me } = useAdmin();
  const [who, setWho] = useState(notify.join('\n'));
  const [link, setLink] = useState('');
  const [ask, setAsk] = useState<'renew' | 'unlink' | null>(null);
  const wrong = split(who).filter((a) => !isEmail(a));
  // The address starts with the panel's own, which only the browser knows.
  const url = () => `${location.origin}${feed}`;
  const copy = async (text: string, done: string) => { try { await navigator.clipboard.writeText(text); toast(done); } catch { toast('Copying did not work.', { bad: true }); } };
  const connect = () => act(async () => {
    const r = await api<Synced & { email: string }>('POST', 'google', { url: link });
    toast(r.problem ? `Connected, but the calendar is not up to date: ${r.problem}` : `Connected to ${r.email}.`, { bad: Boolean(r.problem) });
    setLink('');
  });
  // Google knows a calendar by its address in base64, and picks the right account from the end of this link.
  const sharing = google && `https://calendar.google.com/calendar/r/settings/calendar/${btoa(google.calendar).replace(/=+$/, '')}?authuser=${encodeURIComponent(google.email)}`;
  return (
    <>
      {google
        ? <Card title="The band’s Gmail" about={<>Connected to <b>{google.email}</b>.</>}>
          {fault && <p className="note">The last email about a new request did not go out: {fault}</p>}
          {late && <p className="note">The shared calendar is behind: {late}</p>}
          <div className="row wrap">
            <button type="button" className="btn" disabled={busy} onClick={() => act(() => api('POST', 'mailtest'), `Test sent to ${me.email}. Not there? Look in spam.`)}>Send me a test</button>
            <button type="button" className="btn" disabled={busy} onClick={() => act(async () => { const a = await api<Synced>('POST', 'sync'); if (a.problem) throw new Error(a.problem); }, 'The calendar is up to date.')}>Update the calendar</button>
            {<button type="button" className="btn quiet" onClick={() => setAsk('unlink')}>Disconnect</button>}
          </div>
        </Card>
        : <Card title="Connect the band’s Gmail" about="It sends the emails and holds a calendar with all confirmed gigs. It is free, and you only do this once. Best done on a computer.">
          {script ? <>
            <ol className="steps plain">
              <li><i>1</i><span>Sign in to the band’s Gmail, then <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">open a new script</a>.</span></li>
              <li><i>2</i><span>Remove what is in there, paste this script and save it.<br /><button type="button" className="btn" onClick={() => copy(script, 'Script copied.')}>Copy the script</button></span></li>
              <li><i>3</i><span>Choose <b>Deploy</b>, <b>New deployment</b>, and pick <b>Web app</b> behind the gear. Set “Execute as” to <b>Me</b> and “Who has access” to <b>Anyone</b> (not “Anyone with Google account”), then press <b>Deploy</b>.</span></li>
              <li><i>4</i><span>Google asks for permission. It warns that it does not know this app, which is right: it is your own. Choose <b>Advanced</b>, then <b>Go to</b> the project, and tick every box. The script can send email and manage calendars, but cannot read any mail.</span></li>
              <li><i>5</i><span>Copy the link under “Web app” and paste it here.</span></li>
            </ol>
            <form className="stack after" onSubmit={(e) => { e.preventDefault(); connect(); }}>
              <Text label="Web app link" value={link} max={400} example="https://script.google.com/macros/s/…/exec" onChange={setLink} />
              <button className="btn red" disabled={busy || !link.trim()}>{busy ? 'Connecting…' : 'Connect'}</button>
            </form>
          </> : <p className="muted">Reload this page to get the script.</p>}
        </Card>}
      {google && <Looking email={google.email} script={script} copy={copy} />}
      <Card title="Who hears about new requests?" about="They get an email as soon as someone asks for a gig on the site. Replying to it writes back to that person.">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); act(() => api('PUT', 'notify', { notify: split(who) }), 'Saved.'); }}>
          <div><Text label="Email addresses" value={who} max={2000} rows={2} example={google?.email || me.email} onChange={setWho} hint="One per line." />{wrong.length > 0 && <small className="wrong">This does not look right: {wrong.join(', ')}</small>}</div>
          <button className="btn red" disabled={busy || split(who).join() === notify.join() || wrong.length > 0}>Save</button>
        </form>
      </Card>
      {google && <Card title="Share the calendar with the band" about="All confirmed gigs are in the calendar “Dallas 1pm gigs”. Changes in the panel show up there right away.">
        <ol className="steps plain">
          <li><i>1</i><span>Open the sharing settings, signed in as <b>{google.email}</b>. You can also get there in Google Calendar: the three dots next to “Dallas 1pm gigs”, then “Settings and sharing”.<br /><a className="btn" href={sharing!} target="_blank" rel="noreferrer">Open sharing settings</a></span></li>
          <li><i>2</i><span>Under “Shared with”, add the email address of each band member. “See all event details” is enough: gigs are changed here, in the panel.</span></li>
          <li><i>3</i><span>Google sends them an email. They open the link in it, and the gigs are in their own calendar.</span></li>
        </ol>
      </Card>}
      <Card title="Someone without Google?" about="With this link the confirmed gigs show up in other calendars, such as the one on an iPhone. It can take a few hours before a change is visible.">
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => { location.href = url().replace(/^https?/, 'webcal'); }}>Add on iPhone or Mac</button>
          <button type="button" className="btn quiet" onClick={() => copy(url(), 'Link copied.')}>Copy the link</button>
          <button type="button" className="btn quiet" onClick={() => setAsk('renew')}>Make a new link</button>
        </div>
        <small className="below">Anyone with this link can see the gigs and contact details, so only share it with the band.</small>
      </Card>
      <Dialog open={ask === 'renew'} onClose={() => setAsk(null)} title="Make a new link?">
        <p>The old link stops working, so everyone who uses it has to add the new one. Do this when the link ended up with someone who should not have it.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setAsk(null)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={() => act(() => api('POST', 'feed'), 'There is a new link.').then((ok) => ok && setAsk(null))}>Make a new link</button></div>
      </Dialog>
      <Dialog open={ask === 'unlink'} onClose={() => setAsk(null)} title="Disconnect this Gmail?">
        <p>Emails stop, and the calendar stays as it is now. Connecting again takes a new copy of the script.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setAsk(null)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={() => act(() => api('DELETE', 'google'), 'Disconnected.').then((ok) => ok && setAsk(null))}>Disconnect</button></div>
      </Dialog>
    </>
  );
}
