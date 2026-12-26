import 'server-only';
import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { dayInWords, readGig, titleOf, today, type Gig, type GigRow, type Status } from '../gigs';
import { Refused, sameSecret } from './auth';
import { calendar, forGoogle, plus, type Entry } from './calendar';
import { db, hasDatabase } from './db';
import { ask, scriptUrl, type Google } from './google';

type Settings = {
  /** Who hears about new requests. */
  notify: string[]; feed: string; panel: string;
  google: Google | null; key: string;
  /** What went wrong last: with an email about a request, and with the calendar. Empty when all is well. */
  fault: string; late: string;
  /** The gigs the calendar was last given. */
  synced: string;
};
type Row = { id: string; data: unknown; status: Status; unread: boolean; at: string; event: string };

export async function settings(): Promise<Settings> {
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'gigs'`;
  return { notify: [], feed: '', panel: '', google: null, key: '', fault: '', late: '', synced: '', ...row?.value };
}
export async function change(part: Partial<Settings>) {
  const sql = await db();
  await sql`insert into settings (key, value) values ('gigs', ${sql.json(part)}) on conflict (key) do update set value = settings.value || excluded.value`;
}
/** The secret end of the calendar address, made on first use. */
export async function feedToken(renew = false) {
  const now = (await settings()).feed;
  if (now && !renew) return now;
  const feed = randomBytes(24).toString('base64url');
  await change({ feed });
  return feed;
}

export async function list(): Promise<GigRow[]> {
  const sql = await db();
  const rows = await sql<Row[]>`select id, data, status, unread, created_at::text as at from bookings order by created_at desc limit 1000`;
  return rows.map((r) => ({ id: r.id, gig: readGig(r.data), status: r.status, unread: r.unread, at: r.at }));
}

/** Days with a confirmed gig, for the calendar on the site. Only the dates: the rest is nobody's business. */
export async function taken(): Promise<string[]> {
  return hasDatabase ? [...new Set((await confirmed()).map((e) => e.gig.day).filter((d) => d >= today()))].sort() : [];
}

const confirmed = async (): Promise<Entry[]> => {
  const sql = await db();
  const rows = await sql<Row[]>`select id, data, event from bookings where status = 'confirmed' order by id`;
  return rows.map((r) => ({ id: r.id, gig: readGig(r.data), event: r.event })).filter((e) => e.gig.day);
};

/**
 * Makes the shared Google calendar match the confirmed gigs that are still to come. It always sends the whole
 * list, so a time it failed is made good by the next one. A gig itself is kept either way.
 */
export async function sync(force = false): Promise<{ calendar?: boolean; problem?: string }> {
  const { google } = await settings();
  if (!google) return {};
  // The number comes before the list. Of two at once, the script then keeps the one with the newest list.
  const sql = await db();
  const [{ rev }] = await sql`update settings set value = value || jsonb_build_object('rev', coalesce((value->>'rev')::int, 0) + 1) where key = 'gigs' returning (value->>'rev')::int as rev`;
  const now = today();
  const gigs = (await confirmed()).filter((e) => e.gig.day >= now).map(forGoogle);
  const state = gigs.map((g) => g.id + g.mark).join();
  const { key, synced, late } = await settings();
  if (!force && !late && state === synced) return {};
  const until = [plus(now, 1100), ...gigs.map((g) => plus(g.day, 3))].sort().at(-1);
  try {
    const a = await ask(google.url, key, 'gigs', { rev, today: now, until, gigs });
    if (!a.old) await change({ synced: state, late: '', ...(a.calendar && { google: { ...google, calendar: a.calendar } }) });
    return { calendar: true };
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    await change({ late: e.message });
    return { problem: e.message };
  }
}

/** Google can take seconds, so the panel does not wait for it. If it fails, the panel says so afterwards. */
export async function soon(later: boolean): Promise<{ calendar?: boolean; problem?: string }> {
  if (!later) return sync();
  after(() => sync().catch((e) => console.error('Calendar not updated', e)));
  return {};
}

export async function send(mail: { to: string[]; subject: string; text: string; replyTo?: string }) {
  const { google, key } = await settings();
  if (!google) throw new Refused(503, 'The band’s Gmail is not connected yet.');
  await ask(google.url, key, 'mail', mail);
}

/** The key that is in the script, made on first use. */
export async function scriptKey() {
  const { key } = await settings();
  if (key) return key;
  const made = randomBytes(24).toString('base64url');
  await change({ key: made });
  return made;
}
export async function connect(input: unknown, panel: string) {
  const url = scriptUrl(input);
  const { email = '', calendar = '', version } = await ask(url, await scriptKey(), 'hello');
  // Until someone chooses otherwise, that Gmail is also where new requests are announced.
  const { notify } = await settings();
  await change({ google: { url, email, calendar, version }, panel, notify: notify.length || !email ? notify : [email], fault: '', late: '', synced: '' });
  return { email, ...(await sync(true)) };
}
/** After the script was replaced by a newer one, at the same address. */
export async function renew() {
  const { google, key } = await settings();
  if (!google) throw new Refused(400, 'The band’s Gmail is not connected.');
  const { email = google.email, calendar = google.calendar, version } = await ask(google.url, key, 'hello');
  await change({ google: { ...google, email, calendar, version } });
  return sync(true);
}
/** The next connection gets a new key, so the old script is of no use to anyone. */
export async function disconnect() {
  await change({ google: null, key: '', fault: '', late: '', synced: '' });
  const sql = await db();
  await sql`delete from settings where key = 'found'`;
}

const statuses = ['new', 'talks', 'confirmed', 'off'];
export async function save(id: string | null, input: Record<string, unknown>, later = false) {
  const gig = readGig(input.gig);
  const status = input.status as Status;
  if (!statuses.includes(status)) throw new Refused(400, 'Choose how far along this gig is.');
  if (!gig.venue && !gig.city && !gig.name) throw new Refused(400, 'Fill in a venue, a city or a name.');
  if (status === 'confirmed' && !gig.day) throw new Refused(400, 'A confirmed gig needs a date.');
  const event = !id && typeof input.event === 'string' ? input.event.slice(0, 1000) : '';
  const sql = await db();
  const [row] = id
    ? await sql`update bookings set data = ${sql.json(gig)}, status = ${status}, unread = false where id = ${id} returning id`
    : await sql`insert into bookings (data, status, unread, event) values (${sql.json(gig)}, ${status}, false, ${event}) on conflict (event) where event <> '' do nothing returning id`;
  if (!row) throw id ? new Refused(404, 'That gig is no longer there.') : new Refused(409, 'That one was already added.');
  revalidatePath('/');
  return { id: row.id as string, ...(await soon(later)) };
}
export async function remove(id: string, later = false) {
  const sql = await db();
  const [row] = await sql`delete from bookings where id = ${id} returning event`;
  if (!row) throw new Refused(404, 'That gig is no longer there.');
  // Deleted for good, so the panel does not come back with it from the calendar.
  if (row.event) await sql`insert into not_gigs values (${row.event}) on conflict do nothing`;
  revalidatePath('/');
  return soon(later);
}

/** A request from the form on the site. */
export async function request(gig: Gig) { const sql = await db(); await sql`insert into bookings (data) values (${sql.json(gig)})`; await sql`insert into asked values (${today()}, 1) on conflict (day) do update set n = asked.n + 1`; }

/** Tells the people on the list about a new request. A failure shows up in the panel. */
export async function announce(gig: Gig) {
  const { notify, panel, fault, google } = await settings();
  if (!notify.length || !google) return;
  const rows = [['Date', dayInWords(gig.day)], ['Venue', gig.venue], ['City', gig.city], ['Kind of event', gig.kind], ['Name', gig.name], ['Email', gig.email], ['Phone', gig.phone]].filter(([, v]) => v);
  try {
    await send({ to: notify, replyTo: gig.email, subject: `Gig request: ${titleOf(gig)}${gig.day ? `, ${dayInWords(gig.day)}` : ''}`, text: `Someone wants to book Dallas 1pm.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nReply to this email to write back to ${gig.name}.${panel ? `\nPlan it in the panel: ${panel}/admin/gigs` : ''}` });
    if (fault) await change({ fault: '' });
  } catch (e) { await change({ fault: e instanceof Refused ? e.message : 'The email could not be sent.' }); }
}

/** The calendar people can subscribe to: confirmed gigs only. */
export async function feed(token: string): Promise<string | null> {
  const s = await settings();
  if (!s.feed || !sameSecret(token, s.feed)) return null;
  return calendar(await confirmed());
}
