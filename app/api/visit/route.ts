// The site tells us about a visit or a download. It never gets an error back: counting is not the visitor's problem.
import { after } from 'next/server';
import { hasDatabase } from '@/lib/server/db';
import { count } from '@/lib/server/stats';

export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  const text = await request.text().catch(() => '');
  if (hasDatabase && (!site || site === 'same-origin') && text.length < 500) {
    after(async () => { try { await count(request, JSON.parse(text)); } catch (e) { console.error('Visit not counted', e); } });
  }
  return new Response(null, { status: 204 });
}
