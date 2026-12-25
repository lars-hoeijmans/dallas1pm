import 'server-only';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db, hasDatabase } from './db';

/** Admins change the site, plan the gigs and manage people. Members can look, and manage their own account. */
export type Role = 'admin' | 'member';
export type User = { id: string; email: string; name: string; role: Role };

const secure = process.env.NODE_ENV === 'production' && process.env.ADMIN_INSECURE_COOKIE !== '1';
const COOKIE = secure ? '__Host-d1pm' : 'd1pm';
const DAYS = 30;

export class Refused extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const digest = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = digest;

// Passwords: scrypt with a random salt each.
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((done, fail) => scrypt(password.normalize('NFKC'), salt, 64, { N: 2 ** 15, r: 8, p: 3, maxmem: 128 * 1024 * 1024 }, (e, key) => (e ? fail(e) : done(key))));
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`;
}
export async function checkPassword(password: string, saved: string) {
  const [salt, key] = saved.split('.').map((p) => Buffer.from(p, 'base64'));
  return timingSafeEqual(await derive(password, salt), key);
}
let decoy: Promise<string> | undefined;
/** Takes as long as a real check, so an unknown email address cannot be told apart. */
export const checkNothing = async (password: string) => { await checkPassword(password, await (decoy ??= hashPassword(newToken()))); };

export function goodPassword(password: unknown, email: string): asserts password is string {
  if (typeof password !== 'string' || password.length < 10) throw new Refused(400, 'Use at least 10 characters. A few random words work well.');
  if (password.length > 200) throw new Refused(400, 'That password is too long.');
  const low = password.toLowerCase();
  if (new Set(low).size < 5 || /^(password|wachtwoord|qwerty|1234567|welkom|dallas ?1 ?pm)/.test(low) || low.includes(email.split('@')[0].toLowerCase()) && low.length < email.split('@')[0].length + 6) throw new Refused(400, 'That password is too easy to guess. Try a few random words.');
}

export async function callerIp() {
  const h = await headers();
  return h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

/** Counts a try and refuses once there have been too many in the window. */
export async function throttle(key: string, max: number, minutes: number) {
  const sql = await db();
  const k = digest(key);
  await sql`insert into attempts (key) values (${k})`;
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from attempts where key = ${k} and at > now() - make_interval(mins => ${minutes})`;
  if (Math.random() < 0.05) await sql`delete from attempts where at < now() - interval '1 day'`;
  if (n > max) throw new Refused(429, `Too many tries. Wait ${minutes} minutes and try again.`);
}
export const forgive = async (key: string) => { const sql = await db(); await sql`delete from attempts where key = ${digest(key)}`; };

export async function startSession(userId: string) {
  const sql = await db();
  const token = newToken();
  await sql`delete from sessions where expires_at < now()`;
  await sql`insert into sessions (token, user_id, expires_at) values (${digest(token)}, ${userId}, now() + make_interval(days => ${DAYS}))`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: DAYS * 86400 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) { const sql = await db(); await sql`delete from sessions where token = ${digest(token)}`; }
  jar.set(COOKIE, '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 });
}

/** Signs a person out everywhere, except (when asked) on the device they are using now. */
export async function endOtherSessions(userId: string, keepThis: boolean) {
  const sql = await db();
  const token = (await cookies()).get(COOKIE)?.value;
  await sql`delete from sessions where user_id = ${userId} and token <> ${keepThis && token ? digest(token) : ''}`;
}

/** Who is signed in, checked against the database on every request. */
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!hasDatabase || !token) return null;
  const sql = await db();
  const [row] = await sql<(User & { stale: boolean })[]>`
    select u.id, u.email, u.name, u.role, s.seen_at < now() - interval '1 day' as stale
    from sessions s join users u on u.id = s.user_id
    where s.token = ${digest(token)} and s.expires_at > now()`;
  if (!row) return null;
  if (row.stale) await sql`update sessions set seen_at = now() where token = ${digest(token)}`;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
});

export const anyUsers = async () => { const sql = await db(); return (await sql`select 1 from users limit 1`).length > 0; };

/** For pages: the signed-in person, or off to the right screen. */
export async function pageUser(): Promise<User> {
  if (!hasDatabase) redirect('/admin/setup');
  const user = await currentUser();
  if (user) return user;
  redirect(await anyUsers() ? '/admin/login' : '/admin/setup');
}

export const sameSecret = (a: string, b: string) => timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
