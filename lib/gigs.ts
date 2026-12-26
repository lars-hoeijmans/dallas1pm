// A gig, from the first request to the night itself. Used by the panel, the server and the calendars.
export type Status = 'new' | 'talks' | 'confirmed' | 'off';
export type Gig = {
  /** YYYY-MM-DD, or empty when there is no date yet. */
  day: string; start: string; end: string;
  venue: string; city: string; kind: string; name: string; email: string; phone: string;
  /** Goes along in the band's calendar. */
  notes: string;
  /** Stays in the panel. */
  own: string;
};
/** An event in a calendar of the band that is not in here yet. */
export type Found = {
  id: string;
  /** The name of the calendar it is in. */
  calendar: string; title: string;
  /** What it would be as a gig: the best guess, to be corrected. */
  gig: Gig;
  /** How many days it takes. */
  days: number;
  /** It looks like a gig. The others are only shown on request. */
  likely: boolean;
};
export type GigRow = { id: string; gig: Gig; status: Status; unread: boolean; at: string };

const limits: Record<keyof Gig, number> = { day: 10, start: 5, end: 5, venue: 120, city: 80, kind: 40, name: 100, email: 200, phone: 40, notes: 1500, own: 1500 };
export const emptyGig = Object.fromEntries(Object.keys(limits).map((k) => [k, ''])) as Gig;

export const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export const isEmail = (v: string) => v.length <= 200 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(v);

/** Turns anything into a complete gig: every field is trimmed to its limit, or empty. */
export function readGig(raw: unknown): Gig {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const gig = { ...emptyGig };
  for (const k of Object.keys(limits) as (keyof Gig)[]) {
    const v = typeof o[k] === 'string' ? o[k].replace(k === 'notes' || k === 'own' ? /[^\P{Cc}\n]/gu : /\p{Cc}+/gu, k === 'notes' || k === 'own' ? '' : ' ').trim().slice(0, limits[k]) : '';
    gig[k] = v;
  }
  if (!isDay(gig.day)) gig.day = '';
  for (const k of ['start', 'end'] as const) if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(gig[k])) gig[k] = '';
  // Requests from before gigs had a real date kept it as words, such as "12 June 2027".
  if (!gig.day && typeof o.date === 'string' && o.date) { const t = Date.parse(`${o.date} UTC`); if (!Number.isNaN(t)) gig.day = new Date(t).toISOString().slice(0, 10); }
  return gig;
}

export const placeOf = (g: Gig) => [g.venue, g.city].filter(Boolean).join(', ');
export const titleOf = (g: Gig) => placeOf(g) || g.name || 'Gig';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthOf = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1].slice(0, 3);
/** Written out here, because servers and browsers each have their own way with commas. */
export function dayInWords(day: string, short = false) {
  if (!day) return 'No date yet';
  const d = new Date(day);
  const [weekday, month] = [DAYS[d.getUTCDay()], MONTHS[d.getUTCMonth()]].map((w) => (short ? w.slice(0, 3) : w));
  return `${weekday} ${d.getUTCDate()} ${month} ${d.getUTCFullYear()}`;
}
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Amsterdam' });
