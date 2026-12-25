import 'server-only';
import { randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { dayInWords, readGig, titleOf, today, type Gig, type GigRow, type Notify, type Status } from '../gigs';
import { Refused, sameSecret } from './auth';
import { calendar, invitation, type Entry } from './calendar';
import { db, hasDatabase } from './db';
import { hasMail, send, sender } from './mail';

type Settings = Notify & { feed: string; panel: string; fault: string };
type Row = { id: string; data: unknown; status: Status; unread: boolean; at: string; seq: number; invited: string[]; sent: Gig | null };

export async function settings(): Promise<Settings> {
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'gigs'`;
  return { notify: [], band: [], feed: '', panel: '', fault: '', ...row?.value };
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

// What people see in their calendar. Only a change in this is worth a new message.
const shown = ({ own, email, ...g }: Gig): Gig => ({ ...g, own: '', email: '' });
const same = (a: Gig | null, b: Gig) => Boolean(a) && (Object.keys(b) as (keyof Gig)[]).every((k) => a![k] === b[k]);
const less = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));

async function rowOf(id: string): Promise<Row> {
  const sql = await db();
  const [row] = await sql<Row[]>`select id, data, status, unread, created_at::text as at, seq, invited, sent from bookings where id = ${id}`;
  if (!row) throw new Refused(404, 'That gig is no longer there.');
  return row;
}

/** Whether the band's calendars are behind on this gig. */
function behind(r: Row, band: string[]) {
  const gig = readGig(r.data);
  if (gig.day && gig.day < today()) return false;
  if (r.status !== 'confirmed') return r.invited.length > 0;
  return less(band, r.invited).length > 0 || less(r.invited, band).length > 0 || (r.invited.length > 0 && !same(r.sent, shown(gig)));
}

export async function list(): Promise<GigRow[]> {
  const sql = await db();
  const { band } = await settings();
  const rows = await sql<Row[]>`select id, data, status, unread, created_at::text as at, seq, invited, sent from bookings order by created_at desc limit 1000`;
  return rows.map((r) => ({ id: r.id, gig: readGig(r.data), status: r.status, unread: r.unread, at: r.at, invited: r.invited, waiting: behind(r, band) }));
}
export async function unread() { const sql = await db(); const [r] = await sql`select count(*)::int as n from bookings where unread`; return r.n as number; }

/** Days with a confirmed gig, for the calendar on the site. Only the dates: the rest is nobody's business. */
export async function taken(): Promise<string[]> {
  if (!hasDatabase) return [];
  const sql = await db();
  const rows = await sql<Row[]>`select data from bookings where status = 'confirmed'`;
  return [...new Set(rows.map((r) => readGig(r.data).day).filter((d) => d >= today()))].sort();
}

/** Brings everyone's calendar in line with one gig: invites, changes and cancellations. Gives the number of people told. */
async function sync(id: string, off = false): Promise<number> {
  const sql = await db();
  const r = await rowOf(id);
  const { band } = await settings();
  if (!behind(off ? { ...r, status: 'off' } : r, band)) return 0;
  const gig = shown(readGig(r.data));
  const target = r.status === 'confirmed' && !off ? band : [];
  const out = less(r.invited, target);
  const changed = r.invited.length > 0 && !same(r.sent, gig);
  const to = changed ? target : less(target, r.invited);
  const seq = r.seq + 1;
  const mail = (method: 'REQUEST' | 'CANCEL', g: Gig, people: string[], what: string, text: string) => send({
    to: people, subject: `${what}: ${titleOf(g)}, ${dayInWords(g.day)}`, text, calendar: { method, content: invitation(method, { id, gig: g, status: 'confirmed', seq }, sender, method === 'CANCEL' ? people : target) },
  });
  const words = (g: Gig) => [titleOf(g), dayInWords(g.day), g.start && `${g.start}${g.end ? ` to ${g.end}` : ''}`, g.notes].filter(Boolean).join('\n');
  if (out.length) {
    const was = r.sent ?? gig;
    await mail('CANCEL', was, out, 'Gig cancelled', `This gig is off, or you are no longer on the list for it.\n\n${words(was)}`);
    await sql`update bookings set invited = ${less(r.invited, out)}, seq = ${seq} where id = ${id}`;
  }
  if (to.length) {
    await mail('REQUEST', gig, to, changed ? 'Gig changed' : 'Gig', `${changed ? 'Something changed for this gig.' : 'This gig is confirmed.'} Accept the invitation to keep it in your calendar.\n\n${words(gig)}`);
    await sql`update bookings set invited = ${target}, sent = ${sql.json(gig)}, seq = ${seq} where id = ${id}`;
  }
  return new Set([...out, ...to]).size;
}

/** A gig is always kept, also when the mail fails: then the panel says so and offers to try again. */
async function told(id: string) {
  if (!hasMail) return { told: 0 };
  try { return { told: await sync(id) }; } catch (e) { if (e instanceof Refused) return { told: 0, problem: e.message }; throw e; }
}

const statuses = ['new', 'talks', 'confirmed', 'off'];
export async function save(id: string | null, input: Record<string, unknown>) {
  const gig = readGig(input.gig);
  const status = input.status as Status;
  if (!statuses.includes(status)) throw new Refused(400, 'Choose how far along this gig is.');
  if (!gig.venue && !gig.city && !gig.name) throw new Refused(400, 'Fill in a venue, a city or a name.');
  if (status === 'confirmed' && !gig.day) throw new Refused(400, 'A confirmed gig needs a date.');
  const sql = await db();
  const [row] = id
    ? await sql`update bookings set data = ${sql.json(gig)}, status = ${status}, unread = false where id = ${id} returning id`
    : await sql`insert into bookings (data, status, unread) values (${sql.json(gig)}, ${status}, false) returning id`;
  if (!row) throw new Refused(404, 'That gig is no longer there.');
  revalidatePath('/');
  return { id: row.id as string, ...(await told(row.id)) };
}
export async function remove(id: string) {
  const sql = await db();
  const r = await rowOf(id);
  if (r.invited.length) await sync(id, true); // never leaves a gig behind in people's calendars
  await sql`delete from bookings where id = ${id}`;
  revalidatePath('/');
}

/** Someone was added to or taken off the band's list: the coming gigs follow. */
export async function syncAll() {
  if (!hasMail) return { told: 0 };
  let n = 0;
  for (const g of await list()) {
    if (!g.waiting) continue;
    const r = await told(g.id);
    if (r.problem) return { told: n, problem: r.problem };
    if (r.told) n++;
  }
  return { told: n };
}

/** A request from the form on the site. */
export async function request(gig: Gig) { const sql = await db(); await sql`insert into bookings (data) values (${sql.json(gig)})`; }

/** Tells the people on the list about a new request. A failure shows up in the panel. */
export async function announce(gig: Gig) {
  const { notify, panel, fault } = await settings();
  if (!notify.length || !hasMail) return;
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
  const sql = await db();
  const rows = await sql<Row[]>`select id, data, status, seq from bookings where status = 'confirmed' order by created_at desc limit 1000`;
  return calendar(rows.map((r): Entry => ({ id: r.id, gig: readGig(r.data), status: r.status, seq: r.seq })).filter((e) => e.gig.day));
}
