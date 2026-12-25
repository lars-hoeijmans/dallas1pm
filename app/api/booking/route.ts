// Emails a booking request through Resend. Set RESEND_API_KEY, BOOKING_TO and BOOKING_FROM to switch it on.
const FIELDS = ['name', 'email', 'phone', 'venue', 'city', 'kind', 'date'] as const;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ error: 'invalid' }, { status: 400 });

  const data = Object.fromEntries(FIELDS.map((k) => [k, typeof body[k] === 'string' ? body[k].replace(/[\r\n]+/g, ' ').trim().slice(0, 200) : ''])) as Record<(typeof FIELDS)[number], string>;
  if (!data.name || !/^\S+@\S+\.\S+$/.test(data.email)) return Response.json({ error: 'invalid' }, { status: 400 });

  const { RESEND_API_KEY, BOOKING_TO, BOOKING_FROM } = process.env;
  if (!RESEND_API_KEY || !BOOKING_TO || !BOOKING_FROM) return Response.json({ error: 'not_configured' }, { status: 503 });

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
  });
  if (!res.ok) return Response.json({ error: 'send_failed' }, { status: 502 });
  return Response.json({ ok: true });
}
