import 'server-only';
import postgres from 'postgres';

const address = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
export const hasDatabase = Boolean(address);

const store = globalThis as unknown as { d1pm?: { sql: postgres.Sql; ready?: Promise<unknown> } };

function connect() {
  const u = new URL(address);
  const local = ['localhost', '127.0.0.1'].includes(u.hostname);
  // Extra settings in the address (such as channel_binding) are not understood by every server.
  u.search = '';
  return postgres(u.toString(), {
    max: 3,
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
    role text not null check (role in ('owner', 'editor')),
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
    role text not null check (role in ('owner', 'editor')),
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
  -- Gigs. seq, invited and sent say what the band's calendars were last told.
  create table if not exists bookings (
    id uuid primary key default gen_random_uuid(),
    data jsonb not null,
    unread boolean not null default true,
    created_at timestamptz not null default now()
  );
  alter table bookings add column if not exists status text not null default 'new';
  alter table bookings add column if not exists seq int not null default 0;
  alter table bookings add column if not exists invited text[] not null default '{}';
  alter table bookings add column if not exists sent jsonb;
  create table if not exists settings (key text primary key, value jsonb not null);
`;

/** The database, with its tables made on first use. */
export async function db() {
  if (!hasDatabase) throw new Error('No database is connected.');
  const s = (store.d1pm ??= { sql: connect() });
  s.ready ??= s.sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(19790415)`;
    await tx.unsafe(tables);
  }).catch((e) => { s.ready = undefined; throw e; });
  await s.ready;
  return s.sql;
}
