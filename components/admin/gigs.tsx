'use client';

import Link from 'next/link';
import { useState } from 'react';
import { dayInWords, emptyGig, isEmail, monthOf, titleOf, today, type Gig, type GigRow, type Notify, type Status } from '@/lib/gigs';
import { api } from './api';
import { Dialog } from './Dialog';
import { Card, Text } from './fields';
import { Icon } from './Icon';
import { useAct, When } from './manage';
import { useAdmin } from './store';

type Told = { told: number; problem?: string };
const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);
const words: Record<Status, string> = { new: 'New request', talks: 'In talks', confirmed: 'Confirmed', off: 'Not happening' };

const Row = ({ row, onOpen }: { row: GigRow; onOpen: () => void }) => {
  const { gig: g, status } = row;
  const [month, day] = g.day ? [monthOf(g.day), Number(g.day.slice(8))] : ['', '?'];
  return (
    <li className={row.unread ? 'new' : ''}>
      <button type="button" className="gig-row" onClick={onOpen}>
        <span className="date" aria-hidden="true"><b>{day}</b>{month && <small>{month}</small>}</span>
        <span><b>{titleOf(g)}</b><small>{dayInWords(g.day, true)}{g.start && `, ${g.start}`}{g.kind && ` · ${g.kind}`}</small>{status === 'new' && <small>Asked by {g.name}, <When at={row.at} /></small>}{row.waiting && <small className="late">Not in everyone’s calendar yet</small>}</span>
        <em className={`tag ${status}`}>{words[status]}</em>
      </button>
    </li>
  );
};

export function Gigs({ rows, mail, notify, band, fault }: { rows: GigRow[]; mail: boolean; fault: string } & Notify) {
  const [open, setOpen] = useState<GigRow | 'add' | null>(null);
  const [old, setOld] = useState(false);
  const now = today();
  const fresh = rows.filter((r) => r.status === 'new');
  const done = (r: GigRow) => r.status === 'off' || (r.gig.day !== '' && r.gig.day < now);
  const soonest = (a: GigRow, b: GigRow) => (a.gig.day || '9').localeCompare(b.gig.day || '9');
  const coming = rows.filter((r) => r.status !== 'new' && !done(r)).sort(soonest);
  const past = rows.filter((r) => r.status !== 'new' && done(r)).sort((a, b) => soonest(b, a));
  const show = (list: GigRow[]) => <ul className="gigs">{list.map((r) => <Row key={r.id} row={r} onOpen={() => setOpen(r)} />)}</ul>;
  return (
    <>
      {fault && <p className="note strong">The last email about a new request did not go out: {fault} <Link href="/admin/calendars">Send a test</Link></p>}
      {(!mail || !notify.length || !band.length) && <Link href="/admin/calendars" className="alert calm"><Icon name="calendars" /><span><b>Emails and calendars are not set up yet</b>Choose who hears about new requests, and whose calendar gigs go in.</span><Icon name="next" /></Link>}
      <section className="gig-part"><h2>New requests</h2>{fresh.length ? show(fresh) : <p className="muted">Nothing new. Requests from the site show up here.</p>}</section>
      <section className="gig-part"><header><h2>Coming up</h2><button type="button" className="btn" onClick={() => setOpen('add')}><Icon name="plus" size={20} />Add a gig</button></header>{coming.length ? show(coming) : <p className="muted">No gigs planned yet. Got one by phone or email? Add it here too.</p>}</section>
      {past.length > 0 && <section className="gig-part"><header><h2>Played or not happening</h2><button type="button" className="btn quiet" aria-expanded={old} onClick={() => setOld(!old)}>{old ? 'Hide' : `Show ${past.length}`}</button></header>{old && show(past)}</section>}
      <Dialog open={open !== null} onClose={() => setOpen(null)} wide title={open === 'add' ? 'Add a gig' : open ? titleOf(open.gig) : ''}>
        {open && <Form row={open === 'add' ? null : open} rows={rows} band={mail ? band : []} onDone={() => setOpen(null)} />}
      </Dialog>
    </>
  );
}

function Form({ row, rows, band, onDone }: { row: GigRow | null; rows: GigRow[]; band: string[]; onDone: () => void }) {
  const { act, busy } = useAct();
  const { toast } = useAdmin();
  const [g, setG] = useState<Gig>(row?.gig ?? emptyGig);
  const [status, setStatus] = useState<Status>(row?.status ?? 'confirmed');
  const [sure, setSure] = useState(false);
  const set = (k: keyof Gig) => (v: string) => setG((old) => ({ ...old, [k]: v }));
  const field = (k: 'day' | 'start' | 'end', label: string, type: string) => <div className="field"><label htmlFor={`g-${k}`}>{label}</label><input id={`g-${k}`} type={type} value={g[k]} onChange={(e) => set(k)(e.target.value)} /></div>;

  const invited = row?.invited ?? [];
  const over = g.day !== '' && g.day < today();
  const clash = g.day && status !== 'off' ? rows.find((r) => r.id !== row?.id && r.gig.day === g.day && (r.status === 'confirmed' || r.status === 'talks')) : undefined;
  const news = (Object.keys(g) as (keyof Gig)[]).some((k) => k !== 'own' && k !== 'email' && g[k] !== row?.gig[k]);
  // What saving does to people's calendars, said before it happens.
  const effect = over ? '' : status === 'confirmed'
    ? !invited.length && band.length ? `${people(band.length)} will get an invitation for their calendar.`
      : invited.length && (news || row?.waiting) ? `The change goes to ${people(new Set([...band, ...invited]).size)} and into their calendars.` : ''
    : invited.length ? `This takes the gig out of the calendars of ${people(invited.length)}.` : '';

  const tell = (r: Told, saved: string) => (r.problem ? toast(`Saved, but the calendars are not up to date: ${r.problem}`, { bad: true }) : toast(r.told ? `${saved} Sent to ${people(r.told)}.` : saved));
  const save = () => act(async () => {
    tell(await api<Told>(row ? 'PATCH' : 'POST', row ? `gigs/${row.id}` : 'gigs', { gig: g, status }), row ? 'Saved.' : 'Gig added.');
    onDone();
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }}>
      {row?.status === 'new' && <p className="muted">Asked by {g.name}, <When at={row.at} /></p>}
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
      <details className="fold" open={!row}><summary>Contact and kind of event</summary>
        <div className="two-up"><Text label="Contact name" value={g.name} max={100} onChange={set('name')} /><Text label="Kind of event" value={g.kind} max={40} onChange={set('kind')} /></div>
        <div className="two-up"><Text label="Email address" type="email" value={g.email} max={200} onChange={set('email')} /><Text label="Phone number" type="tel" value={g.phone} max={40} onChange={set('phone')} /></div>
      </details>
      {invited.length > 0 && <p className="right"><Icon name="check" size={20} />Sent to {people(invited.length)}</p>}
      {effect && <p className="effect">{effect}</p>}
      {sure
        ? <div className="row end wrap"><span className="sure">Delete this gig for good?{invited.length > 0 && !over && ' It also leaves people’s calendars.'}</span><button type="button" className="btn" onClick={() => setSure(false)}>Keep it</button><button type="button" className="btn red" disabled={busy} onClick={() => act(() => api('DELETE', `gigs/${row!.id}`), 'Gig deleted.').then((ok) => ok && onDone())}>Delete</button></div>
        : <div className="row end">{row && <button type="button" className="btn quiet" onClick={() => setSure(true)}>Delete</button>}<span className="grow" />{status === 'new' ? <span className="muted">Choose how far along it is to save</span> : <button className="btn red" disabled={busy}>{busy ? 'Saving…' : effect ? 'Save and send' : 'Save'}</button>}</div>}
    </form>
  );
}

const split = (text: string) => [...new Set(text.toLowerCase().split(/[\s,;]+/).filter(Boolean))];

export function Calendars({ notify, band, mail, from, feed, storedFault }: { mail: boolean; from: string; feed: string; storedFault: string } & Notify) {
  const { act, busy } = useAct();
  const { toast, me } = useAdmin();
  const [who, setWho] = useState({ notify: notify.join('\n'), band: band.join('\n') });
  const [renew, setRenew] = useState(false);
  const wrong = (k: keyof Notify) => split(who[k]).filter((a) => !isEmail(a));
  const same = (k: keyof Notify, was: string[]) => split(who[k]).join() === was.join();
  const save = (k: keyof Notify) => act(async () => {
    const r = await api<Told>('PUT', 'notify', { [k]: split(who[k]) });
    toast(r.problem ? `Saved, but not every calendar is up to date: ${r.problem}` : r.told ? `Saved. Calendars updated for ${r.told === 1 ? '1 gig' : `${r.told} gigs`}.` : 'Saved.', { bad: Boolean(r.problem) });
  });
  const list = (k: keyof Notify, was: string[], label: string, hint: string) => (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); save(k); }}>
      <div><Text label={label} value={who[k]} max={2000} rows={k === 'band' ? 5 : 2} example={`${me.email}`} onChange={(v) => setWho({ ...who, [k]: v })} hint={hint} />{wrong(k).length > 0 && <small className="wrong">This does not look right: {wrong(k).join(', ')}</small>}</div>
      <button className="btn red" disabled={busy || same(k, was) || wrong(k).length > 0}>Save</button>
    </form>
  );
  // The address starts with the panel's own, which only the browser knows.
  const url = () => `${location.origin}${feed}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url()); toast('Link copied.'); } catch { toast('Copying did not work.', { bad: true }); } };
  return (
    <>
      {mail
        ? <Card title="Email" about={<>Messages are sent from <b>{from}</b>.</>}>
          {storedFault && <p className="note">The last email about a new request did not go out: {storedFault}</p>}
          <button type="button" className="btn" disabled={busy} onClick={() => act(() => api('POST', 'mailtest'), `Test sent to ${me.email}. Not there? Look in spam.`)}>Send me a test</button>
        </Card>
        : <Card title="Connect a Gmail account first" about="Emails and invitations are sent through a free Gmail account, for example one for the band. You only do this once.">
          <ol className="steps plain">
            <li><i>1</i><span>In that Google account, turn on <a href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noreferrer">2-Step Verification</a>.</span></li>
            <li><i>2</i><span>Make an <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">app password</a>. Google shows 16 letters.</span></li>
            <li><i>3</i><span>In the Vercel project, add <b>GMAIL_ADDRESS</b> and <b>GMAIL_APP_PASSWORD</b> under Environment Variables, and redeploy.</span></li>
          </ol>
        </Card>}
      <Card title="Who hears about new requests?" about="They get an email as soon as someone asks for a gig on the site. Replying to it writes back to that person.">{list('notify', notify, 'Email addresses', 'One per line.')}</Card>
      <Card title="Whose calendar do gigs go in?" about="When you confirm a gig, everyone here gets a calendar invitation. Changes and cancellations follow by themselves.">{list('band', band, 'Email addresses of the band', 'One per line. Someone you add gets all confirmed gigs that are still to come.')}
        {mail && split(who.band).includes(from) && <p className="note after">{from} sends the invitations, and Google does not always show those in the sender’s own calendar. Use the calendar link below for that account.</p>}
      </Card>
      <Card title="Or follow all gigs in one calendar" about="An extra calendar with every gig, including the ones still in talks. Google checks it for changes a few times a day, so invitations are faster. Using both shows a gig twice.">
        <div className="row wrap">
          <button type="button" className="btn" onClick={() => window.open(`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(url().replace(/^https?/, 'webcal'))}`, '_blank', 'noopener')}>Add to Google Calendar</button>
          <button type="button" className="btn" onClick={() => { location.href = url().replace(/^https?/, 'webcal'); }}>Add on iPhone or Mac</button>
          <button type="button" className="btn quiet" onClick={copy}>Copy the link</button>
          <button type="button" className="btn quiet" onClick={() => setRenew(true)}>Make a new link</button>
        </div>
        <small className="below">Anyone with this link can see the gigs and contact details, so only share it with the band.</small>
      </Card>
      <Dialog open={renew} onClose={() => setRenew(false)} title="Make a new link?">
        <p>The old link stops working, so everyone who uses it has to add the new one. Do this when the link ended up with someone who should not have it.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setRenew(false)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={() => act(() => api('POST', 'feed'), 'There is a new link.').then((ok) => ok && setRenew(false))}>Make a new link</button></div>
      </Dialog>
    </>
  );
}
