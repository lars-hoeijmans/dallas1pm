import 'server-only';
import { placeOf, titleOf, type Gig, type Status } from '../gigs';

// iCalendar (RFC 5545), which Google, Apple and Outlook all read.
export type Entry = { id: string; gig: Gig; status: Status; seq: number };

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
const plus = (day: string, days: number) => new Date(Date.parse(day) + days * 86400_000).toISOString().slice(0, 10);

function times({ day, start, end }: Gig) {
  if (!start) return [`DTSTART;VALUE=DATE:${flat(day)}`, `DTEND;VALUE=DATE:${flat(plus(day, 1))}`];
  // Without an end time, three hours are kept free. An end before the start is after midnight.
  const [h, m] = start.split(':').map(Number);
  const until = end || `${String((h + 3) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const at = (d: string, t: string) => `TZID=Europe/Amsterdam:${flat(d)}T${t.replace(':', '')}00`;
  return [`DTSTART;${at(day, start)}`, `DTEND;${at(until <= start ? plus(day, 1) : day, until)}`];
}

function event({ id, gig, status, seq }: Entry, more: string[] = []) {
  const contact = [gig.name, gig.phone].filter(Boolean).join(', ');
  const about = [gig.kind, gig.notes, contact && `Contact: ${contact}`].filter(Boolean).join('\n\n');
  return ['BEGIN:VEVENT', `UID:gig-${id}@dallas1pm`, `SEQUENCE:${seq}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, ...times(gig),
    `SUMMARY:${safe(`${status === 'talks' ? 'Option: ' : ''}Dallas 1pm: ${titleOf(gig)}`)}`, ...(placeOf(gig) ? [`LOCATION:${safe(placeOf(gig))}`] : []), ...(about ? [`DESCRIPTION:${safe(about)}`] : []), ...more, 'END:VEVENT'];
}

const wrap = (method: string, events: string[][], more: string[] = []) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dallas 1pm//Gigs//EN', 'CALSCALE:GREGORIAN', `METHOD:${method}`, ...more, ...ZONE, ...events.flat(), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';

/** An invitation, a change to one, or its cancellation. */
export const invitation = (method: 'REQUEST' | 'CANCEL', entry: Entry, from: string, to: string[]) => wrap(method, [event(entry, [
  `ORGANIZER;CN=Dallas 1pm:mailto:${from}`,
  ...to.map((a) => `ATTENDEE;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${a}`),
  `STATUS:${method === 'CANCEL' ? 'CANCELLED' : 'CONFIRMED'}`,
])]);

/** All gigs as one calendar to subscribe to. */
export const calendar = (entries: Entry[]) => wrap('PUBLISH', entries.map((e) => event(e, [`STATUS:${e.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'}`])), ['X-WR-CALNAME:Dallas 1pm gigs', 'X-WR-TIMEZONE:Europe/Amsterdam', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H']);
