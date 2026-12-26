// Shows that are in a Google calendar already, but not in the panel. It only ever suggests them: someone says
// whether it is a gig, because a wrong guess would close a free day on the site.
import 'server-only';
import { revalidatePath } from 'next/cache';
import { readGig, today, type Found, type Gig } from '../gigs';
import { Refused } from './auth';
import { plus } from './calendar';
import { db } from './db';
import { settings, soon } from './gigs';
import { ask, upToDate } from './google';

export type Watched = { id: string; name: string };
type Look = { watch: Watched[]; /** When it last looked. */ at: string; fault: string; events: Found[] };

/** How far ahead it looks. */
const DAYS = 730;
const fromPanel = /@dallas1pm$/;

async function saved(): Promise<Look> {
  const sql = await db();
  const [row] = await sql`select value from settings where key = 'found'`;
  return { watch: [], at: '', fault: '', events: [], ...row?.value };
}
async function keep(part: Partial<Look>) {
  const sql = await db();
  await sql`insert into settings (key, value) values ('found', ${sql.json(part)}) on conflict (key) do update set value = settings.value || excluded.value`;
}

/** What still needs an answer, for the panel. */
export async function open(): Promise<Look> {
  const sql = await db();
  const [look, done] = await Promise.all([saved(), sql<{ event: string }[]>`select event from bookings where event <> '' union select event from not_gigs`]);
  const known = new Set(done.map((r) => r.event));
  const now = today();
  return { ...look, events: look.events.filter((e) => !known.has(e.id) && e.gig.day >= now) };
}

async function script() {
  const { google, key } = await settings();
  if (!google) throw new Refused(400, 'The band’s Gmail is not connected.');
  if (!upToDate(google)) throw new Refused(400, 'This needs the newer script first.');
  return { google, call: (action: 'calendars' | 'find', data?: object) => ask(google.url, key, action, data) };
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object') : []);
const watched = (v: unknown): Watched[] => rows(v).map((c) => ({ id: str(c.id, 300), name: str(c.name, 120) || 'Calendar' })).filter((c) => c.id);

export async function calendars() {
  const { google, call } = await script();
  // The panel's own calendar comes first: shows typed into it by hand are the likeliest find.
  const all = watched((await call('calendars')).calendars).map((c) => ({ ...c, own: c.id === google.calendar }));
  return { calendars: all.sort((a, b) => Number(b.own) - Number(a.own) || a.name.localeCompare(b.name)) };
}

export async function watch(v: unknown) {
  const list = watched(v);
  if (list.length > 20) throw new Refused(400, 'That is more than 20 calendars.');
  await keep({ watch: list, fault: '', events: [] });
  return list.length ? look() : { found: 0 };
}

export async function look(): Promise<{ found: number }> {
  const { watch: list } = await saved();
  if (!list.length) return { found: 0 };
  try {
    const { google, call } = await script();
    const now = today();
    const a = await call('find', { today: now, until: plus(now, DAYS), calendars: list.map((c) => c.id) });
    const gone = Array.isArray(a.gone) ? list.filter((c) => (a.gone as unknown[]).includes(c.id)) : [];
    const seen = new Set<string>();
    const events = rows(a.events).flatMap((e) => {
      const from = list.find((c) => c.id === e.calendar);
      const f = from && read(e, from.name, from.id === google.calendar);
      // The same event can be in several calendars, and a calendar can hold what the panel itself sent out.
      if (!f || f.gig.day < now || fromPanel.test(f.id) || seen.has(f.id)) return [];
      seen.add(f.id);
      return [f];
    }).sort((x, y) => x.gig.day.localeCompare(y.gig.day));
    const fault = gone.length ? `The band’s Gmail can no longer see “${gone.map((c) => c.name).join('”, “')}”.` : !events.length && a.hidden ? 'Google does not show what the events are. Share the calendar with “See all event details”.' : '';
    await keep({ at: new Date().toISOString(), fault, events });
    return { found: (await open()).events.filter((e) => e.likely).length };
  } catch (e) {
    if (e instanceof Refused) await keep({ at: new Date().toISOString(), fault: e.message });
    throw e;
  }
}

/** Says an event is not a gig, or takes that back. */
export async function skip(id: string, yes: boolean) {
  const sql = await db();
  if (!yes) await sql`delete from not_gigs where event = ${id}`;
  else if ((await saved()).events.some((e) => e.id === id)) await sql`insert into not_gigs values (${id}) on conflict do nothing`;
}

/** Adds several at once, the way they were read. */
export async function addAll(ids: unknown, later: boolean) {
  const wanted = new Set(Array.isArray(ids) ? ids : []);
  const list = (await open()).events.filter((e) => wanted.has(e.id));
  if (!list.length) throw new Refused(400, 'Those were already added.');
  const sql = await db();
  await sql.begin(async (tx) => { for (const e of list) await tx`insert into bookings (data, status, unread, event) values (${tx.json(e.gig)}, 'confirmed', false, ${e.id}) on conflict (event) where event <> '' do nothing`; });
  revalidatePath('/');
  return { added: list.length, ...(await soon(later)) };
}

// Reading an event.
const gigWords = /\b(dallas|gigs?|optredens?|optreden|shows?|concerten?|concert|live|podium|band|tour|metal|rock|saxon|tribute|bikers?|spelen|auftritt|konzert)\b|festival|fest\b|feest|motor|caf[eé]|poppodium/i;
const otherWords = /repetitie|rehears|oefen|verjaardag|birthday|geburtstag|vakantie|holiday|urlaub|tandarts|dentist|dokter|doctor|huisarts|ziekenhuis|vergader|meeting|kapper|bruiloft|begrafenis/i;
/** Words people put in front of the name of the place. */
const front = /^(?:(?:dallas\s*1\s*pm|dallas|gig|show|optreden|concert|live|auftritt|konzert)\b\s*(?:[:@|–—-]+\s*)?|(?:in|at|bij|te|@)\s+|[:@|–—-]+\s*)/i;
const lands = /^(the netherlands|netherlands|nederland|belgium|belgi[ëe]|belgique|germany|deutschland|duitsland|nl|be|de)$/i;

/** Google keeps descriptions as HTML when someone used its own editor. */
const plain = (s: string) => s.replace(/<br\s*\/?>|<\/(p|li|div)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

function cityIn(parts: string[]) {
  for (const p of parts) {
    // A postcode comes right before the town: 5401 AB Uden, 47533 Kleve, 9000 Gent.
    const m = /\b(?:[A-Z]{1,2}-)?\d{4,5}(?:\s?[A-Z]{2}\b)?\s+(\D+)$/.exec(p);
    if (m) return m[1].trim();
  }
  return parts.length > 1 && !/\d/.test(parts.at(-1)!) ? parts.at(-1)! : '';
}

export function read(e: Record<string, unknown>, calendar: string, own: boolean): Found | null {
  const id = str(e.id, 1000), title = str(e.title, 200).replace(/\s+/g, ' ');
  const [day, at] = str(e.start, 16).split(' '), [last, until] = str(e.end, 16).split(' ');
  if (!id || !title || !Number.isFinite(Date.parse(day)) || !Number.isFinite(Date.parse(last))) return null;
  const whole = e.whole === true;
  const nights = Math.round((Date.parse(last) - Date.parse(day)) / 864e5);
  // A whole day ends at midnight. A show that goes on past midnight is still one day.
  const days = whole ? Math.max(1, nights) : nights > 1 || (nights === 1 && until > at) ? nights + 1 : 1;

  let name = title;
  for (let was = ''; was !== name;) { was = name; name = name.replace(front, '').trim(); }
  const place = str(e.place, 300).replace(/\s*\n\s*/g, ', ');
  const parts = place.split(',').map((p) => p.trim()).filter((p) => p && !lands.test(p));
  let city = cityIn(parts);
  if (!place) {
    const split = /^(.+?)\s*(?:,|\s[–—-]\s|\s@\s|\s\bin\b\s)\s*([^,\d]+)$/i.exec(name);
    if (split) [name, city] = [split[1].trim(), split[2].trim()];
  } else if (city && name.toLowerCase().endsWith(city.toLowerCase())) name = name.slice(0, -city.length).replace(/[\s,@–—-]+(?:in|te)?\s*$/i, '').trim();
  const venue = name || (parts[0] === city ? '' : parts[0] ?? '');
  const known = [venue, city].filter(Boolean).join(', ').toLowerCase();
  const about = plain(str(e.about, 3000));
  const likely = !otherWords.test(title) && (own || gigWords.test(`${title} ${calendar}`) || (gigWords.test(about) && Boolean(place)) || (Boolean(place) && !whole && at >= '18:00' && [0, 5, 6].includes(new Date(day).getUTCDay())));
  const gig: Gig = readGig({
    day, start: whole || days > 1 ? '' : at, end: whole || days > 1 ? '' : until, venue: venue || (city ? '' : title), city,
    // What someone wrote down stays with the gig. Of an event that looks like something else, only the title is kept.
    notes: likely ? [place && place.toLowerCase() !== known && `Address: ${place}`, about].filter(Boolean).join('\n\n') : '',
  });
  return { id, calendar, title, gig, days, likely };
}
