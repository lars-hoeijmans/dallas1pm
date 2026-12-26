// Counts visits and downloads in our own database. No cookies, and no address is ever stored.
import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { today } from '../gigs';
import { countryName, regionName } from '../regions';
import { ranges, type Counted, type Stats } from '../stats';
import { db } from './db';
import { siteContent } from './store';

const robots = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram|curl|wget|python|monitor|scan|fetch|axios|http/i;
const tidy = (v: string | null, max: number) => (v ?? '').replace(/\p{Cc}/gu, '').trim().slice(0, max);
const decode = (v: string | null) => { try { return decodeURIComponent(v ?? ''); } catch { return ''; } };

/** The day's own secret. Once it is replaced, nobody can work out who was behind that day's visits. */
async function secret(day: string): Promise<string> {
  const sql = await db();
  const fresh = { day, salt: randomBytes(24).toString('base64url') };
  const [row] = await sql`insert into settings (key, value) values ('visits', ${sql.json(fresh)}) on conflict (key) do update
    set value = case when settings.value->>'day' < ${day} then excluded.value else settings.value end returning value`;
  return row.value.salt;
}

export async function count(request: Request, input: { from?: unknown; file?: unknown }) {
  const h = request.headers;
  const agent = h.get('user-agent') ?? '';
  if (!agent || robots.test(agent)) return;
  const sql = await db();
  const day = today();
  const ip = h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || '';
  const visitor = createHash('sha256').update(`${await secret(day)}|${ip}|${agent}`).digest('base64url').slice(0, 22);

  if (typeof input.file === 'string') {
    // Only files that are really on the site.
    const item = (await siteContent()).downloads.groups.flatMap((g) => g.items).find((i) => i.id === input.file && i.file);
    if (item) await sql`insert into downloads values (${day}, ${visitor}, ${item.id}, ${item.title}) on conflict do nothing`;
    return;
  }
  const source = typeof input.from === 'string' && /^[a-z0-9.-]{3,80}$/.test(input.from) ? input.from.replace(/^(www|m|l|lm|out)\./, '') : '';
  const country = tidy(h.get('x-vercel-ip-country'), 2);
  await sql`insert into visits (day, visitor, country, region, city, source, phone)
    values (${day}, ${visitor}, ${country}, ${tidy(h.get('x-vercel-ip-country-region'), 3)}, ${tidy(decode(h.get('x-vercel-ip-city')), 60)}, ${source}, ${/mobi|iphone|android/i.test(agent)})
    on conflict (day, visitor) do update set views = least(visits.views + 1, 500)`;
}

const plus = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

export async function stats(wanted: number): Promise<Stats> {
  const days = ranges.find(([n]) => n === wanted)?.[0] ?? 30;
  const sql = await db();
  const end = today();
  // Bars of a day, a week or four weeks, so there are never more than about thirty.
  const step = days === 30 ? 1 : days === 90 ? 7 : 28;
  const bars = Math.ceil(days / step);
  const start = plus(end, 1 - bars * step);
  const earlier = plus(start, -bars * step);
  const [perDay, countries, regions, cities, sources, files, [asked], [first], [before]] = await Promise.all([
    sql<{ day: string; n: number; views: number; phones: number }[]>`select day::text, count(*)::int as n, sum(views)::int as views, count(*) filter (where phone)::int as phones from visits where day >= ${start} group by day`,
    sql<{ country: string; n: number }[]>`select country, count(*)::int as n from visits where day >= ${start} group by 1 order by n desc, 1 limit 50`,
    sql<{ country: string; region: string; n: number }[]>`select country, region, count(*)::int as n from visits where day >= ${start} and region <> '' group by 1, 2 order by n desc, 1, 2 limit 50`,
    sql<{ country: string; city: string; n: number }[]>`select country, city, count(*)::int as n from visits where day >= ${start} and city <> '' group by 1, 2 order by n desc, 1, 2 limit 50`,
    sql<{ source: string; n: number }[]>`select source, count(*)::int as n from visits where day >= ${start} group by 1 order by n desc, 1 limit 20`,
    sql<{ title: string; n: number }[]>`select (array_agg(title order by day desc))[1] as title, count(*)::int as n from downloads where day >= ${start} group by file order by n desc, 1 limit 50`,
    sql`select coalesce(sum(n), 0)::int as n from asked where day >= ${start}`,
    sql`select least((select min(day) from visits), (select min(day) from downloads), (select min(day) from asked))::text as day`,
    sql<NonNullable<Stats['before']>[]>`select count(*)::int as visitors, coalesce(sum(views), 0)::int as views,
      (select count(*)::int from downloads where day >= ${earlier} and day < ${start}) as downloads,
      (select coalesce(sum(n), 0)::int from asked where day >= ${earlier} and day < ${start}) as requests
      from visits where day >= ${earlier} and day < ${start}`,
  ]);
  const sum = (rows: { n: number }[]) => rows.reduce((t, r) => t + r.n, 0);
  const line = Array.from({ length: bars }, (_, i) => { const from = plus(start, i * step); return { from, to: plus(from, step - 1), n: 0 }; });
  for (const d of perDay) { const bar = line[Math.floor((Date.parse(d.day) - Date.parse(start)) / 864e5 / step)]; if (bar) bar.n += d.n; }
  const named = (name: string, n: number, also?: string): Counted => ({ name, n, ...(also && { also }) });
  return {
    days, since: first.day ?? '', line,
    visitors: sum(perDay), views: perDay.reduce((t, d) => t + d.views, 0), phones: perDay.reduce((t, d) => t + d.phones, 0),
    downloads: sum(files), requests: asked.n, before: first.day && first.day <= earlier ? { ...before } : null,
    countries: countries.map((r) => named(countryName(r.country), r.n)),
    regions: regions.map((r) => named(regionName(r.country, r.region), r.n, countryName(r.country))),
    cities: cities.map((r) => named(r.city, r.n, countryName(r.country))),
    sources: sources.map((r) => named(r.source || 'Typed in, or from an app', r.n)),
    files: files.map((r) => named(r.title, r.n)),
  };
}
