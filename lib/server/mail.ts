import 'server-only';
import { createTransport } from 'nodemailer';
import { Refused } from './auth';

// Mail goes out through a free Gmail account with an app password. Another server works too, with SMTP_HOST and SMTP_PORT.
export const sender = (process.env.GMAIL_ADDRESS ?? '').trim().toLowerCase();
const pass = (process.env.GMAIL_APP_PASSWORD ?? '').replace(/\s/g, '');
export const hasMail = Boolean(sender && pass);

const host = process.env.SMTP_HOST || 'smtp.gmail.com';
const port = Number(process.env.SMTP_PORT) || 465;

type Mail = { to: string[]; subject: string; text: string; replyTo?: string; calendar?: { method: 'REQUEST' | 'CANCEL'; content: string } };

export async function send({ to, subject, text, replyTo, calendar }: Mail) {
  if (!hasMail) throw new Refused(503, 'Email is not connected yet.');
  if (!to.length) return;
  const door = createTransport({ host, port, secure: port === 465, requireTLS: port !== 465 && host !== '127.0.0.1', auth: { user: sender, pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  try {
    await door.sendMail({ from: { name: 'Dallas 1pm', address: sender }, to, replyTo, subject, text, icalEvent: calendar && { method: calendar.method, content: calendar.content, filename: 'gig.ics' } });
  } catch (e) {
    console.error('Mail not sent', (e as { code?: string }).code, (e as { responseCode?: number }).responseCode);
    throw new Refused(502, (e as { code?: string }).code === 'EAUTH' ? 'Google does not accept the address and app password. Check them in Vercel.' : 'The email could not be sent. Try again in a few minutes.');
  } finally { door.close(); }
}
