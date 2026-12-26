// Everything the admin panel can do. Each action says who may do it; that is checked before it runs.
import { readContent, sectionKeys, type Content, type SectionKey } from '@/lib/content';
import { isEmail } from '@/lib/gigs';
import * as auth from '@/lib/server/auth';
import { Refused, type User } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { saveToFolder, signUpload } from '@/lib/server/files';
import * as found from '@/lib/server/found';
import * as gigs from '@/lib/server/gigs';
import { invitation } from '@/lib/server/invitation';
import { panelData } from '@/lib/server/panel';
import { stats } from '@/lib/server/stats';
import * as store from '@/lib/server/store';
import { after } from 'next/server';

type Input = Record<string, unknown>;
type Call = { request: Request; user: User; input: Input; arg: string };
type Action = { who: 'anyone' | 'member' | 'admin'; raw?: boolean; run: (c: Call) => Promise<unknown> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const need = (id: string) => { if (!UUID.test(id)) throw new Refused(404, 'Not found.'); return id; };
/** Nobody changes their own role or removes themselves, so an admin cannot lock themselves out. */
const other = (id: string, me: User) => { if (need(id) === me.id) throw new Refused(400, 'You cannot do that to your own account. Another admin can.'); return id; };
const email = (v: unknown) => { const e = typeof v === 'string' ? v.trim().toLowerCase() : ''; if (e.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new Refused(400, 'That email address does not look right.'); return e; };
const name = (v: unknown) => { const n = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 60) : ''; if (!n) throw new Refused(400, 'Please fill in a name.'); return n; };
const role = (v: unknown): auth.Role => (v === 'admin' ? 'admin' : 'member');
const sent = (v: unknown) => (typeof v === 'string' ? v.slice(0, 500) : '');

/** A one-time link, valid for a week. Only its hash is kept. An invitation that ran out stays in the list for a while. */
async function makeLink(kind: 'invite' | 'reset', p: { email: string; name: string; role: auth.Role; userId?: string }) {
  const sql = await db();
  const token = auth.newToken();
  await sql`delete from links where email = ${p.email} or expires_at < now() - case kind when 'invite' then interval '60 days' else interval '0' end`;
  await sql`insert into links (token, kind, user_id, email, name, role, expires_at) values (${auth.hashToken(token)}, ${kind}, ${p.userId ?? null}, ${p.email}, ${p.name}, ${p.role}, now() + interval '7 days')`;
  return { path: `/admin/join/${token}` };
}

/** Makes the link and mails it. If the mail does not go out, the admin can still pass the link on. */
async function invite(to: string, as: auth.Role, by: User, request: Request) {
  await auth.throttle(`invite:${by.id}`, 40, 60);
  const { path } = await makeLink('invite', { email: to, name: '', role: as });
  const panel = request.headers.get('origin') ?? `https://${request.headers.get('host')}`;
  try { await gigs.send({ to: [to], ...invitation({ by: by.name, role: as, link: panel + path, panel: `${panel}/admin` }) }); return { path, problem: '' }; } catch (e) {
    if (!(e instanceof Refused)) throw e;
    return { path, problem: e.message };
  }
}

/** Runs a change to the people list, and undoes it if nobody would be left in charge. */
async function keepingAnAdmin(change: (tx: Awaited<ReturnType<typeof db>>) => Promise<unknown>) {
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(19790417)`;
    await change(tx as unknown as typeof sql);
    if (!(await tx`select 1 from users where role = 'admin' limit 1`).length) throw new Refused(400, 'There has to be at least one admin.');
  });
}

const actions: Record<string, Action> = {
  // Everything the panel shows this person, in one go.
  'GET panel': { who: 'member', run: ({ user }) => panelData(user) },
  'GET stats': { who: 'member', run: ({ arg }) => stats(Number(arg)) },

  'POST login': { who: 'anyone', async run({ input }) {
    const address = sent(input.email).trim().toLowerCase();
    const ip = await auth.callerIp();
    await auth.throttle(`login:${ip}`, 30, 15);
    await auth.throttle(`login:${ip}:${address}`, 8, 15);
    await auth.throttle(`login::${address}`, 60, 15);
    const sql = await db();
    const [row] = await sql`select id, password from users where email = ${address}`;
    const ok = row ? await auth.checkPassword(sent(input.password), row.password) : (await auth.checkNothing(sent(input.password)), false);
    if (!ok) throw new Refused(401, 'That email address and password do not match.');
    await auth.forgive(`login:${ip}:${address}`);
    await auth.startSession(row.id);
  } },
  'POST logout': { who: 'anyone', run: () => auth.endSession() },

  // The very first account. Needs the code from the site's settings, and stops working once someone exists.
  'POST setup': { who: 'anyone', async run({ input }) {
    const code = process.env.ADMIN_SETUP_CODE ?? '';
    if (code.length < 8) throw new Refused(503, 'Set ADMIN_SETUP_CODE first (at least 8 characters).');
    await auth.throttle(`setup:${await auth.callerIp()}`, 10, 15);
    if (!auth.sameSecret(sent(input.code).trim(), code)) throw new Refused(401, 'That is not the setup code.');
    const who = { email: email(input.email), name: name(input.name) };
    auth.goodPassword(input.password, who.email);
    const hash = await auth.hashPassword(input.password);
    const sql = await db();
    const id = await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(19790417)`;
      if ((await tx`select 1 from users limit 1`).length) throw new Refused(403, 'Setup is already done. Please sign in.');
      const [row] = await tx`insert into users (email, name, role, password) values (${who.email}, ${who.name}, 'admin', ${hash}) returning id`;
      return row.id as string;
    });
    await auth.startSession(id);
  } },

  // Accepting an invitation, or choosing a new password from a reset link.
  'POST join': { who: 'anyone', async run({ input }) {
    await auth.throttle(`join:${await auth.callerIp()}`, 20, 15);
    const token = auth.hashToken(sent(input.token));
    const sql = await db();
    const [seen] = await sql`select kind, email, name from links where token = ${token} and expires_at > now()`;
    if (!seen) throw new Refused(410, 'This link has expired or was already used. Ask for a new one.');
    auth.goodPassword(input.password, seen.email);
    // Whoever is new says what they are called. Older invitations already have a name.
    const called = seen.kind === 'invite' ? name(input.name || seen.name) : '';
    const hash = await auth.hashPassword(input.password);
    const id = await sql.begin(async (tx) => {
      const [link] = await tx`delete from links where token = ${token} and expires_at > now() returning *`;
      if (!link) throw new Refused(410, 'This link was already used. Ask for a new one.');
      if (link.kind === 'reset') {
        await tx`update users set password = ${hash} where id = ${link.user_id}`;
        await tx`delete from sessions where user_id = ${link.user_id}`;
        return link.user_id as string;
      }
      const [row] = await tx`insert into users (email, name, role, password) values (${link.email}, ${called}, ${link.role}, ${hash}) on conflict (email) do nothing returning id`;
      if (!row) throw new Refused(409, 'There is already an account with this email address.');
      return row.id as string;
    });
    await auth.startSession(id);
  } },

  'PUT content': { who: 'admin', async run({ input, user }) {
    const given = (input.changes ?? {}) as Partial<Record<SectionKey, unknown>>;
    const keys = sectionKeys.filter((k) => Object.hasOwn(given, k));
    if (!keys.length) throw new Refused(400, 'There is nothing to publish.');
    const clean = readContent(given);
    const changes = Object.fromEntries(keys.map((k) => [k, clean[k]])) as Partial<Content>;
    const made = await store.publish(changes, Number(input.base) || 0, user.name, input.force === true);
    after(() => store.tidy().catch((e) => console.error('Tidying up failed', e)));
    return made;
  } },
  'GET content': { who: 'admin', run: () => store.latest() },
  'POST restore': { who: 'admin', async run({ input, user }) {
    const id = Number(input.id);
    return store.publish(Number.isSafeInteger(id) && id > 0 ? await store.version(id) : readContent({}), 0, user.name, true);
  } },

  'POST upload': { who: 'admin', run: ({ input }) => signUpload(input) },
  'PUT folder': { who: 'admin', raw: true, async run({ request }) { return saveToFolder(new URL(request.url).searchParams.get('path') ?? '', request.headers.get('content-type') ?? '', await request.arrayBuffer()); } },

  'POST gigs': { who: 'admin', run: ({ input }) => gigs.save(null, input, input.later === true) },
  'PATCH gigs': { who: 'admin', run: ({ arg, input }) => gigs.save(need(arg), input, input.later === true) },
  'DELETE gigs': { who: 'admin', run: ({ arg, input }) => gigs.remove(need(arg), input.later === true) },
  'PUT notify': { who: 'admin', async run({ input, request }) {
    if (!Array.isArray(input.notify) || input.notify.length > 25) throw new Refused(400, 'That is more than 25 addresses.');
    const notify = [...new Set(input.notify.map(email))];
    if (!notify.every(isEmail)) throw new Refused(400, 'That email address does not look right.');
    // The panel's own address is remembered for the link in the emails.
    await gigs.change({ notify, panel: request.headers.get('origin') ?? '' });
  } },
  'POST feed': { who: 'admin', async run() { await gigs.feedToken(true); } },
  'POST mailtest': { who: 'admin', async run({ user }) {
    await auth.throttle(`mailtest:${user.id}`, 10, 60);
    await gigs.send({ to: [user.email], subject: 'Test from the Dallas 1pm site', text: 'It works. Gig requests from the site are sent from this address.' });
    await gigs.change({ fault: '' });
  } },
  'POST sync': { who: 'admin', run: () => gigs.sync(true) },
  // The key in the script can send mail from the band's account, so only admins get to see it.
  'POST google': { who: 'admin', run: ({ input, request }) => gigs.connect(input.url, request.headers.get('origin') ?? '') },
  'DELETE google': { who: 'admin', run: () => gigs.disconnect() },
  'POST renew': { who: 'admin', run: () => gigs.renew() },

  // Shows that are in a calendar already, but not in here.
  'GET calendars': { who: 'admin', run: () => found.calendars() },
  'PUT watch': { who: 'admin', run: ({ input }) => found.watch(input.calendars) },
  'POST look': { who: 'admin', run: () => found.look() },
  'POST skip': { who: 'admin', run: ({ input }) => found.skip(String(input.id), true) },
  'DELETE skip': { who: 'admin', run: ({ input }) => found.skip(String(input.id), false) },
  'POST found': { who: 'admin', run: ({ input }) => found.addAll(input.ids, input.later === true) },

  'POST people': { who: 'admin', async run({ input, user, request }) {
    const to = email(input.email);
    const sql = await db();
    if ((await sql`select 1 from users where email = ${to}`).length) throw new Refused(409, 'That person already has an account.');
    return invite(to, role(input.role), user, request);
  } },
  'POST invites': { who: 'admin', async run({ input, user, request }) {
    const sql = await db();
    const [old] = await sql`select email, role from links where kind = 'invite' and email = ${email(input.email)}`;
    if (!old) throw new Refused(404, 'That invitation is no longer there.');
    return invite(old.email, old.role, user, request);
  } },
  'POST reset': { who: 'admin', async run({ arg }) {
    const sql = await db();
    const [u] = await sql`select id, email, name, role from users where id = ${need(arg)}`;
    if (!u) throw new Refused(404, 'That person no longer has an account.');
    return makeLink('reset', { email: u.email, name: u.name, role: u.role, userId: u.id });
  } },
  'PATCH people': { who: 'admin', run: ({ arg, input, user }) => keepingAnAdmin((tx) => tx`update users set role = ${role(input.role)} where id = ${other(arg, user)}`) },
  'DELETE people': { who: 'admin', run: ({ arg, user }) => keepingAnAdmin((tx) => tx`delete from users where id = ${other(arg, user)}`) },
  'DELETE invites': { who: 'admin', async run({ input }) { const sql = await db(); await sql`delete from links where email = ${email(input.email)}`; } },

  'PATCH account': { who: 'member', async run({ input, user }) { const sql = await db(); await sql`update users set name = ${name(input.name)} where id = ${user.id}`; } },
  'POST password': { who: 'member', async run({ input, user }) {
    await auth.throttle(`password:${user.id}`, 8, 15);
    const sql = await db();
    const [row] = await sql`select password from users where id = ${user.id}`;
    if (!row || !(await auth.checkPassword(sent(input.current), row.password))) throw new Refused(400, 'Your current password is not right.');
    auth.goodPassword(input.password, user.email);
    await sql`update users set password = ${await auth.hashPassword(input.password)} where id = ${user.id}`;
    await sql`delete from links where user_id = ${user.id}`;
    await auth.endOtherSessions(user.id, true);
  } },
  'POST signout-others': { who: 'member', run: ({ user }) => auth.endOtherSessions(user.id, true) },
};

/** Changes are only taken from the panel's own pages, never from another website. */
function sameSite(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  if (!origin) return site === 'same-origin' || request.method === 'GET';
  try { return new URL(origin).host === request.headers.get('host'); } catch { return false; }
}

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const [what, arg = '', ...more] = (await params).path;
    const action = Object.hasOwn(actions, `${request.method} ${what}`) && !more.length ? actions[`${request.method} ${what}`] : null;
    if (!action) throw new Refused(404, 'Not found.');
    if (!sameSite(request)) throw new Refused(403, 'This request did not come from the admin panel.');
    const user = action.who === 'anyone' ? null : await auth.currentUser();
    if (action.who !== 'anyone' && !user) throw new Refused(401, 'You have been signed out. Sign in again to go on.');
    if (action.who === 'admin' && user!.role !== 'admin') throw new Refused(403, 'Only an admin can do that.');
    let input: Input = {};
    if (!action.raw && request.method !== 'GET') {
      const body = await request.text();
      if (body.length > 1_000_000) throw new Refused(413, 'That is too much at once.');
      if (body) { try { input = JSON.parse(body); } catch { throw new Refused(400, 'Unreadable request.'); } }
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Refused(400, 'Unreadable request.');
    }
    return Response.json((await action.run({ request, user: user!, input, arg })) ?? { ok: true });
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: e.message }, { status: e.status });
    console.error('Admin request failed', e);
    return Response.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500 });
  }
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
