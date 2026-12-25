// The gigs as a calendar for Google, Apple or Outlook. The address is the key: it is long, random and can be renewed.
import { hasDatabase } from '@/lib/server/db';
import { feed } from '@/lib/server/gigs';

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const text = hasDatabase ? await feed((await params).token.replace(/\.ics$/, '')) : null;
  if (text === null) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(text, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="dallas1pm.ics"', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex' } });
}
