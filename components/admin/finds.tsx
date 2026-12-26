'use client';

import { useState } from 'react';
import { dayInWords, monthOf, titleOf, type Found } from '@/lib/gigs';
import type { Watched } from '@/lib/server/found';
import { api } from './api';
import { Dialog } from './Dialog';
import { Card, Switch } from './fields';
import { GigWindow } from './gigs';
import { Go } from './Go';
import { Icon } from './Icon';
import { useAct, When } from './manage';
import { useAdmin } from './store';

const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '');
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Looks in the chosen calendars now, and says what came of it. */
export function useLook() {
  const { toast } = useAdmin();
  const { act, busy } = useAct();
  return { busy, look: () => act(async () => { const { found } = await api<{ found: number }>('POST', 'look'); toast(found ? `${count(found, 'possible gig')} to check.` : 'Nothing new in the calendar.'); }) };
}

/** Events in the band's calendars that are not in the panel yet, each with the question whether it is a gig. */
export function Finds({ short }: { short?: boolean }) {
  const { data: { admin, gigs }, reload, toast } = useAdmin();
  const { act, busy } = useAct();
  const [open, setOpen] = useState<Found | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [sure, setSure] = useState(false);
  if (!admin) return null;
  const events = admin.look.events.filter((e) => !gone.includes(e.id));
  const likely = events.filter((e) => e.likely), others = events.filter((e) => !e.likely);
  const twin = (e: Found) => gigs.find((r) => r.gig.day === e.gig.day && (r.status === 'confirmed' || r.status === 'talks'));
  // Two on one day, or something of several days, is for a person to look at.
  const plain = likely.filter((e) => e.days === 1 && !twin(e) && likely.filter((o) => o.gig.day === e.gig.day).length === 1);

  const skip = (e: Found) => {
    setGone((all) => [...all, e.id]);
    const back = () => setGone((all) => all.filter((id) => id !== e.id));
    act(async () => {
      try { await api('POST', 'skip', { id: e.id }); } catch (err) { back(); throw err; }
      toast(`“${e.title}” is left out.`, { action: { label: 'Undo', run: () => act(async () => { await api('DELETE', 'skip', { id: e.id }); back(); }) } });
    });
  };
  const addAll = () => act(async () => {
    const { added } = await api<{ added: number }>('POST', 'found', { ids: plain.map((e) => e.id), later: true });
    toast(`${count(added, 'gig')} added.`);
    setTimeout(reload, 6000);
  }).then((ok) => ok && setSure(false));

  const row = (e: Found) => {
    const same = twin(e), name = titleOf(e.gig);
    return (
      <li key={e.id} className="find">
        <span className="date" aria-hidden="true"><b>{Number(e.gig.day.slice(8))}</b><small>{monthOf(e.gig.day)}</small></span>
        <span>
          <b>{name}</b>
          <small>{dayInWords(e.gig.day, true)}{e.gig.start && `, ${e.gig.start}`}{e.days > 1 && `, ${e.days} days`}</small>
          <small>{bare(name) === bare(e.title) ? 'In' : `“${e.title}” in`} {e.calendar}</small>
          {same && <small className="twin">You already have {titleOf(same.gig)} that day.</small>}
        </span>
        <span className="answers">
          <button type="button" className="btn" disabled={busy} onClick={() => setOpen(e)} aria-label={`${same ? 'Add anyway' : 'Yes, a gig'}: ${e.title}`}>{same ? 'Add anyway' : 'Yes, a gig'}</button>
          <button type="button" className="btn quiet" disabled={busy} onClick={() => skip(e)} aria-label={`${same ? 'Same gig' : 'Not a gig'}: ${e.title}`}>{same ? 'Same gig' : 'Not a gig'}</button>
        </span>
      </li>
    );
  };
  const window = <GigWindow open={open && 'add'} found={open ?? undefined} onClose={() => setOpen(null)} />;

  if (short) return likely.length ? (
    <Card title={likely.length === 1 ? 'Is this a gig?' : 'Are these gigs?'} about="Found in your calendar, but not in here yet." side={likely.length > 3 ? <Go href="/admin/gigs" className="all">All {likely.length}<Icon name="next" size={18} /></Go> : undefined}>
      <ul className="gigs">{likely.slice(0, 3).map(row)}</ul>{window}
    </Card>
  ) : window;
  return (
    <>
      {events.length > 0 && <section className="gig-part">
        <header><h2>{likely.length ? 'Found in your calendar' : 'In your calendar'}</h2>{plain.length > 1 && <button type="button" className="btn" onClick={() => setSure(true)}>{plain.length === likely.length ? `Add all ${plain.length}` : `Add ${plain.length} at once`}</button>}</header>
        {likely.length > 0 && <ul className="gigs">{likely.map(row)}</ul>}
        {others.length > 0 && <>
          <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Hide' : 'Show'} {count(others.length, 'event')} that {others.length === 1 ? 'does' : 'do'} not look like {others.length === 1 ? 'a gig' : 'gigs'}</button>
          {more && <ul className="gigs">{others.map(row)}</ul>}
        </>}
      </section>}
      {window}
      <Dialog open={sure} onClose={() => setSure(false)} title={`Add ${count(plain.length, 'gig')}?`}>
        <ul className="brief">{plain.map((e) => <li key={e.id}><span>{dayInWords(e.gig.day, true)}</span><b>{titleOf(e.gig)}</b></li>)}</ul>
        <p>They are added as confirmed, so nobody can request these days on the site. You can still change them afterwards.{plain.length < likely.length && ' The others stay in the list, because they need a closer look.'}</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setSure(false)}>Cancel</button><button type="button" className="btn red" disabled={busy} onClick={addAll}>{busy ? 'Adding…' : 'Add them'}</button></div>
      </Dialog>
    </>
  );
}

/** Where the panel looks for shows, with the one-time update of the script that makes it possible. */
export function Looking({ email, script, copy }: { email: string; script: string; copy: (text: string, done: string) => void }) {
  const { data: { admin }, toast } = useAdmin();
  const { act, busy } = useAct();
  const { look: again, busy: looking } = useLook();
  const { watch, at, fault, events } = admin!.look;
  const [all, setAll] = useState<(Watched & { own: boolean })[] | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const choose = () => act(async () => {
    const { calendars } = await api<{ calendars: (Watched & { own: boolean })[] }>('GET', 'calendars');
    setOn(watch.length ? watch.map((w) => w.id) : calendars.filter((c) => c.own).map((c) => c.id));
    setAll(calendars);
  });
  const save = () => act(async () => {
    const list = all!.filter((c) => on.includes(c.id)).map(({ id, name }) => ({ id, name }));
    const { found } = await api<{ found: number }>('PUT', 'watch', { calendars: list });
    setAll(null);
    toast(!list.length ? 'The panel no longer looks in your calendars.' : found ? `${count(found, 'possible gig')} to check.` : 'Saved. There is nothing new in there now.');
  });
  const likely = events.filter((e) => e.likely).length;
  return (
    <Card title="Shows that are already in a calendar" about="The panel looks for shows that are not in here yet, and asks you which ones are gigs. Nothing is added without your answer.">
      {script ? <>
        <p className="muted from">This needs a newer version of the script in Google, once. Until then everything keeps working as it does now. Best done on a computer.</p>
        <ol className="steps plain">
          <li><i>1</i><span>Signed in as <b>{email}</b>, <a href="https://script.google.com/home" target="_blank" rel="noreferrer">open your scripts</a> and choose the one you made for this site.</span></li>
          <li><i>2</i><span>Remove what is in there, paste the new script and save it.<br /><button type="button" className="btn" onClick={() => copy(script, 'Script copied.')}>Copy the new script</button></span></li>
          <li><i>3</i><span>Choose <b>Deploy</b>, then <b>Manage deployments</b>. Press the pencil, set “Version” to <b>New version</b>, and press <b>Deploy</b>. The link stays the same.</span></li>
        </ol>
        <button type="button" className="btn red after" disabled={busy} onClick={() => act(() => api('POST', 'renew'), 'The new script works. Now choose the calendars.')}>{busy ? 'Checking…' : 'I’ve done this'}</button>
      </> : <>
        {fault && <p className="note">{fault}</p>}
        {watch.length > 0 && <p>It looks in <b>{watch.map((w) => w.name).join(', ')}</b>.{at && <small className="below tight">Last time: <When at={at} />. It looks again by itself when you open the panel.</small>}</p>}
        <div className="row wrap gap">
          {watch.length > 0 && <button type="button" className="btn" disabled={looking || busy} onClick={again}>{looking ? 'Looking…' : 'Look now'}</button>}
          <button type="button" className={watch.length ? 'btn quiet' : 'btn red'} disabled={busy || looking} onClick={choose}>{busy && !all ? 'One moment…' : watch.length ? 'Change calendars' : 'Choose calendars'}</button>
          {likely > 0 && <Go href="/admin/gigs" className="all">{count(likely, 'possible gig')} to check<Icon name="next" size={18} /></Go>}
        </div>
      </>}
      <Dialog open={all !== null} onClose={() => setAll(null)} title="Where are your shows?">
        <div className="picks">{all?.map((c) => <Switch key={c.id} label={c.name} hint={c.own ? 'The panel’s own calendar. Finds shows someone typed in there.' : undefined} on={on.includes(c.id)} onChange={(yes) => setOn((old) => (yes ? [...old, c.id] : old.filter((id) => id !== c.id)))} />)}</div>
        <details className="fold"><summary>Is your calendar not in this list?</summary>
          <p>These are the calendars <b>{email}</b> can see. For someone’s own Google calendar: open its “Settings and sharing” in Google Calendar, share it with <b>{email}</b>, and choose “See all event details”. Then open the link in the email that address gets.</p>
          <p>For a calendar on an iPhone: make it public in the Calendar app, copy the link, and add it in the Google Calendar of <b>{email}</b> under “Other calendars”, “From URL”.</p>
        </details>
        <p className="muted">Every admin of this panel sees what is found, so only choose calendars with shows in them.</p>
        <div className="row end"><button type="button" className="btn" onClick={() => setAll(null)}>Cancel</button><button type="button" className="btn red" disabled={busy || (!on.length && !watch.length)} onClick={save}>{busy ? 'Looking…' : on.length ? 'Look in here' : 'Stop looking'}</button></div>
      </Dialog>
    </Card>
  );
}
