// A booking request is kept in the admin panel (with a database) and emailed through Resend (with its keys). Either is enough.
import { callerIp, Refused, throttle } from '@/lib/server/auth';
import { hasDatabase } from '@/lib/server/db';
import { addBooking } from '@/lib/server/store';

const FIELDS = ['name', 'email', 'phone', 'venue', 'city', 'kind', 'date'] as const;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ error: 'invalid' }, { status: 400 });

  const data = Object.fromEntries(FIELDS.map((k) => [k, typeof body[k] === 'string' ? body[k].replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : ''])) as Record<(typeof FIELDS)[number], string>;
  if (!data.name || !/^\S+@\S+\.\S+$/.test(data.email)) return Response.json({ error: 'invalid' }, { status: 400 });

  const { RESEND_API_KEY, BOOKING_TO, BOOKING_FROM } = process.env;
  const mail = Boolean(RESEND_API_KEY && BOOKING_TO && BOOKING_FROM);
  if (!hasDatabase && !mail) return Response.json({ error: 'not_configured' }, { status: 503 });

  let kept = false;
  if (hasDatabase) {
    try {
      await throttle(`booking:${await callerIp()}`, 10, 60);
      await addBooking(data);
      kept = true;
    } catch (e) {
      if (e instanceof Refused) return Response.json({ error: 'too_many' }, { status: 429 });
      console.error('Booking not saved', e);
    }
  }

  let sent = false;
  if (mail) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: BOOKING_FROM,
        to: BOOKING_TO,
        reply_to: data.email,
        subject: `Booking request from ${data.name}`,
        text: FIELDS.map((k) => `${k}: ${data[k] || '-'}`).join('\n'),
      }),
    }).catch(() => null);
    sent = Boolean(res?.ok);
    if (!sent) console.error('Booking email failed', res?.status);
  }
  return kept || sent ? Response.json({ ok: true }) : Response.json({ error: 'send_failed' }, { status: 502 });
}
