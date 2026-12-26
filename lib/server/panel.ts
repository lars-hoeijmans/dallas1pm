import 'server-only';
import { defaults, type Content } from '../content';
import type { GigRow } from '../gigs';
import type { Stats } from '../stats';
import type { User } from './auth';
import { db } from './db';
import * as found from './found';
import * as gigs from './gigs';
import { upToDate } from './google';
import { scriptFor } from './google-script';
import { stats } from './stats';
import { latest, versions, type Version } from './store';

export type Person = { id: string; name: string; email: string; role: User['role'] };
export type Invite = { email: string; name: string; /** When the link stops working. */ at: string; over: boolean };
export type PanelData = {
  me: User; content: Content; version: number;
  gigs: GigRow[]; stats: Stats; feed: string;
  /** Only for admins. */
  admin: null | { notify: string[]; google: { email: string; calendar: string } | null; /** The script to paste at Google, as long as the newest one is not there yet. */ script: string; look: Awaited<ReturnType<typeof found.open>>; fault: string; late: string; versions: Version[]; people: Person[]; invites: Invite[] };
};

/** Everything the panel shows, at once, so moving around in it does not need the server. Members only get what is theirs to see. */
export async function panelData(me: User): Promise<PanelData> {
  const [rows, numbers, token] = await Promise.all([gigs.list(), stats(30), gigs.feedToken()]);
  const shared = { me, stats: numbers, feed: `/calendar/${token}.ics` };
  if (me.role !== 'admin') return { ...shared, content: defaults, version: 0, gigs: rows.map((r) => ({ ...r, gig: { ...r.gig, own: '' } })), admin: null };
  const sql = await db();
  const [{ id, content }, s, history, look, people, invites] = await Promise.all([
    latest(), gigs.settings(), versions(), found.open(),
    sql<Person[]>`select id, name, email, role from users order by created_at`,
    sql<Invite[]>`select email, name, expires_at::text as at, expires_at <= now() as over from links where kind = 'invite' order by expires_at`,
  ]);
  return {
    ...shared, content, version: id, gigs: rows,
    admin: {
      notify: s.notify, fault: s.fault, late: s.late, google: s.google && { email: s.google.email, calendar: s.google.calendar },
      script: s.google && upToDate(s.google) ? '' : scriptFor(await gigs.scriptKey()), look,
      versions: history.map((v) => ({ ...v })), people: people.map((p) => ({ ...p })), invites: invites.map((v) => ({ ...v })),
    },
  };
}
