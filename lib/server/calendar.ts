import 'server-only';
import { createHash } from 'node:crypto';
import { placeOf, titleOf, type Gig } from '../gigs';

// iCalendar (RFC 5545), which Google, Apple and Outlook all read.
export type Entry = { id: string; gig: Gig; /** The event in a calendar it was made from, or empty. */ event?: string };

const ZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Amsterdam', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
const safe = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Lines may be 75 bytes long; the rest goes on the next one, after a space. */
function fold(line: string) {
  const out: string[] = [];
  let now = '', bytes = 0;
  for (const c of line) {
    const n = Buffer.byteLength(c);
    if (bytes + n > 73) { out.push(now); now = ' '; bytes = 1; }
    now += c;
    bytes += n;
  }
  return [...out, now].join('\r\n');
}

const flat = (day: string) => day.replaceAll('-', '');
export const plus = (day: string, days: number) => new Date(Date.parse(day) + days * 86400_000).toISOString().slice(0, 10);

/** When a gig starts and ends. Without a start time it takes the whole day. */
function span({ day, start, end }: Gig) {
  if (!start) return null;
  // Without an end time, three hours are kept free. An end before the start is after midnight.
  const [h, m] = start.split(':').map(Number);
  const until = end || `${String((h + 3) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return { start: [day, start], end: [until <= start ? plus(day, 1) : day, until] };
}
function words(gig: Gig) {
  const contact = [gig.name, gig.phone].filter(Boolean).join(', ');
  return { title: `Dallas 1pm: ${titleOf(gig)}`, place: placeOf(gig), about: [gig.kind, gig.notes, contact && `Contact: ${contact}`].filter(Boolean).join('\n\n') };
}

/** One gig for the shared Google calendar. The mark changes when anything in it does. */
export function forGoogle({ id, gig, event = '' }: Entry) {
  const s = span(gig);
  const e = { id, ...words(gig), day: gig.day, start: s?.start.join(' ') ?? '', end: s?.end.join(' ') ?? '' };
  return { ...e, event, mark: createHash('sha256').update(JSON.stringify(e)).digest('base64url').slice(0, 22) };
}

function event({ id, gig }: Entry) {
  const s = span(gig), { title, place, about } = words(gig);
  const at = ([d, t]: string[]) => `TZID=Europe/Amsterdam:${flat(d)}T${t.replace(':', '')}00`;
  return ['BEGIN:VEVENT', `UID:gig-${id}@dallas1pm`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
    ...(s ? [`DTSTART;${at(s.start)}`, `DTEND;${at(s.end)}`] : [`DTSTART;VALUE=DATE:${flat(gig.day)}`, `DTEND;VALUE=DATE:${flat(plus(gig.day, 1))}`]),
    `SUMMARY:${safe(title)}`, ...(place ? [`LOCATION:${safe(place)}`] : []), ...(about ? [`DESCRIPTION:${safe(about)}`] : []), 'STATUS:CONFIRMED', 'END:VEVENT'];
}

/** All gigs as one calendar to subscribe to. */
export const calendar = (entries: Entry[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dallas 1pm//Gigs//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Dallas 1pm gigs', 'X-WR-TIMEZONE:Europe/Amsterdam', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...ZONE, ...entries.flatMap(event), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
