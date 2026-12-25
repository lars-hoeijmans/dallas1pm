// A gig request from the site. It is kept in the admin panel, and the people chosen there get an email.
import { after } from 'next/server';
import { isEmail, readGig } from '@/lib/gigs';
import { callerIp, Refused, throttle } from '@/lib/server/auth';
import { hasDatabase } from '@/lib/server/db';
import { announce, request as keep, taken } from '@/lib/server/gigs';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const gig = { ...readGig(body), start: '', end: '', notes: '', own: '' };
  if (!gig.name || !isEmail(gig.email)) return Response.json({ error: 'invalid' }, { status: 400 });
  if (!hasDatabase) return Response.json({ error: 'not_configured' }, { status: 503 });
  try {
    await throttle(`booking:${await callerIp()}`, 10, 60);
    if (gig.day && (await taken()).includes(gig.day)) return Response.json({ error: 'taken' }, { status: 409 });
    await keep(gig);
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: 'too_many' }, { status: 429 });
    console.error('Gig request not saved', e);
    return Response.json({ error: 'failed' }, { status: 502 });
  }
  after(async () => {
    // Someone flooding the form should not use up the day's mail. The requests themselves are all kept.
    try { await throttle('booking-mail', 100, 1440); } catch { return; }
    await announce(gig).catch((e) => console.error('Announcing failed', e));
  });
  return Response.json({ ok: true });
}
