import 'server-only';
import { revalidatePath } from 'next/cache';
import { cache } from 'react';
import { defaults, filesIn, readContent, type Content, type SectionKey } from '../content';
import { Refused } from './auth';
import { db, hasDatabase } from './db';
import { removeUnused } from './files';

const KEEP = 40;

export type Version = { id: number; changed: string[]; author: string; at: string };
export type BookingRow = { id: string; data: Record<string, string>; unread: boolean; at: string };

export async function latest(): Promise<{ id: number; content: Content }> {
  const sql = await db();
  const [row] = await sql`select id::int, data from versions order by id desc limit 1`;
  return row ? { id: row.id, content: readContent(row.data) } : { id: 0, content: defaults };
}

/**
 * What the public site shows. With a database connected, an error is passed on: Next.js then keeps
 * serving the last good page instead of the placeholders.
 */
export const siteContent = cache(async () => (hasDatabase ? (await latest()).content : defaults));

/** Puts changed sections live as a new version. Sections someone else changed meanwhile are refused unless forced. */
export async function publish(changes: Partial<Content>, base: number, author: string, force = false) {
  const sql = await db();
  const keys = Object.keys(changes) as SectionKey[];
  const made = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(19790416)`;
    const [last] = await tx`select id::int, data from versions order by id desc limit 1`;
    if (!force) {
      const [clash] = await tx`select author from versions where id > ${base} and changed && ${keys as string[]} order by id desc limit 1`;
      if (clash) throw new Refused(409, `${clash.author} changed the same page while you were working.`);
    }
    const content = { ...(last ? readContent(last.data) : defaults), ...changes };
    const [row] = await tx`insert into versions (data, changed, author) values (${tx.json(content)}, ${keys as string[]}, ${author}) returning id::int`;
    return { id: row.id as number, content };
  });
  revalidatePath('/');
  return made;
}

export async function versions(): Promise<Version[]> {
  const sql = await db();
  return sql<Version[]>`select id::int, changed, author, created_at::text as at from versions order by id desc limit ${KEEP}`;
}

export async function version(id: number): Promise<Content> {
  const sql = await db();
  const [row] = await sql`select data from versions where id = ${id}`;
  if (!row) throw new Refused(404, 'That version is no longer kept.');
  return readContent(row.data);
}

/** Drops versions past the newest forty, and uploads that none of the kept ones use. */
export async function tidy() {
  const sql = await db();
  await sql`delete from versions where id not in (select id from versions order by id desc limit ${KEEP})`;
  const rows = await sql`select data from versions`;
  await removeUnused(new Set(rows.flatMap((r) => filesIn(r.data))));
}

export async function addBooking(data: Record<string, string>) { const sql = await db(); await sql`insert into bookings (data) values (${sql.json(data)})`; }
export async function bookings(): Promise<BookingRow[]> { const sql = await db(); return sql<BookingRow[]>`select id, data, unread, created_at::text as at from bookings order by created_at desc limit 500`; }
export async function unreadBookings() { const sql = await db(); const [r] = await sql`select count(*)::int as n from bookings where unread`; return r.n as number; }
