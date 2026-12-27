import 'server-only';
import postgres from 'postgres';
import { readContent, rider, type Content } from '../content';

const address = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const hasDatabase = Boolean(address);

const store = globalThis as unknown as { d1pm?: { sql: postgres.Sql; ready?: Promise<unknown> } };

function connect() {
  const u = new URL(address);
  const local = ['localhost', '127.0.0.1'].includes(u.hostname);
  // Extra settings in the address (such as channel_binding) are not understood by every server.
  u.search = '';
  return postgres(u.toString(), {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
    ssl: local ? false : u.hostname.endsWith('.neon.tech') ? 'verify-full' : 'require',
    onnotice: () => {},
  });
}

const tables = `
  create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    name text not null,
    role text not null constraint users_role_known check (role in ('admin', 'member')),
    password text not null,
    created_at timestamptz not null default now()
  );
  create table if not exists sessions (
    token text primary key,
    user_id uuid not null references users(id) on delete cascade,
    seen_at timestamptz not null default now(),
    expires_at timestamptz not null
  );
  create table if not exists links (
    token text primary key,
    kind text not null check (kind in ('invite', 'reset')),
    user_id uuid references users(id) on delete cascade,
    email text not null,
    name text not null,
    role text not null constraint links_role_known check (role in ('admin', 'member')),
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
  );
  create table if not exists attempts (key text not null, at timestamptz not null default now());
  create index if not exists attempts_key on attempts (key, at);
  create table if not exists versions (
    id bigint generated always as identity primary key,
    data jsonb not null,
    changed text[] not null,
    author text not null,
    created_at timestamptz not null default now()
  );
  -- Gigs, from request to confirmed.
  create table if not exists bookings (
    id uuid primary key default gen_random_uuid(),
    data jsonb not null,
    unread boolean not null default true,
    created_at timestamptz not null default now()
  );
  alter table bookings add column if not exists status text not null default 'new';
  -- The calendar event a gig was made from, and the events someone said are not a gig.
  alter table bookings add column if not exists event text not null default '';
  create unique index if not exists bookings_event on bookings (event) where event <> '';
  create table if not exists not_gigs (event text primary key);
  create table if not exists settings (key text primary key, value jsonb not null);
  -- Roles used to be called owner and editor.
  do $$ declare t text; begin
    foreach t in array array['users', 'links'] loop
      if exists (select from pg_constraint where conname = t || '_role_check' and conrelid = t::regclass) then
        execute format('alter table %I drop constraint %I', t, t || '_role_check');
        execute format('update %I set role = case role when ''owner'' then ''admin'' else ''member'' end', t);
        execute format('alter table %I add constraint %I check (role in (''admin'', ''member''))', t, t || '_role_known');
      end if;
    end loop;
  end $$;
  -- Visitors, once per day. \`visitor\` is a scramble that cannot be traced back to anyone after that day.
  create table if not exists visits (
    day date not null, visitor text not null,
    country text not null, region text not null, city text not null,
    source text not null, phone boolean not null, views int not null default 1,
    primary key (day, visitor)
  );
  create table if not exists downloads (day date not null, visitor text not null, file text not null, title text not null, primary key (day, visitor, file));
  create table if not exists asked (day date primary key, n int not null);
`;
/** Goes up when the tables above change. */
const VERSION = 5;

/** One quick look, so a server that just woke up does not go through all the tables. */
const made = (sql: postgres.Sql) => sql`select 1 from settings where key = 'tables' and value = ${VERSION}`.then((r) => r.length > 0, () => false);

/** Changes the downloads that were saved in the panel: once, as a change like any other. After that it is up to the admins. */
async function changeDownloads(tx: postgres.TransactionSql, name: string, change: (d: Content['downloads']) => boolean) {
  if (!(await tx`insert into settings (key, value) values (${name}, 'true') on conflict (key) do nothing returning key`).length) return;
  await tx`select pg_advisory_xact_lock(19790416)`;
  const [last] = await tx`select data from versions order by id desc limit 1`;
  if (!last) return;
  const content = readContent(last.data);
  if (change(content.downloads)) await tx`insert into versions (data, changed, author) values (${tx.json(content)}, ${['downloads']}, 'Site update')`;
}

/** The technical rider came when the downloads were already saved. */
const addRider = (tx: postgres.TransactionSql) => changeDownloads(tx, 'rider', (d) => {
  const item = d.groups.flatMap((g) => g.items).find((i) => i.id === rider.id);
  if (!item || item.file) return false;
  item.file = rider.file;
  if (item.about === 'Sound, light and backline') item.about = rider.about;
  return true;
});

/** The rider holds the stage plan, so the empty row for it goes. */
const dropPlan = (tx: postgres.TransactionSql) => changeDownloads(tx, 'no-plan', (d) => {
  const group = d.groups.find((g) => g.items.some((i) => i.id === 'plan' && !i.file));
  if (!group) return false;
  group.items = group.items.filter((i) => i.id !== 'plan');
  return true;
});

/** The database, with its tables made on first use. */
export async function db() {
  if (!hasDatabase) throw new Error('No database is connected.');
  const s = (store.d1pm ??= { sql: connect() });
  s.ready ??= made(s.sql).then(async (done) => { if (!done) await s.sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(19790415)`;
    await tx.unsafe(tables);
    await addRider(tx);
    await dropPlan(tx);
    await tx`insert into settings (key, value) values ('tables', ${VERSION}) on conflict (key) do update set value = excluded.value`;
  }); }).catch((e) => { s.ready = undefined; throw e; });
  await s.ready;
  return s.sql;
}
