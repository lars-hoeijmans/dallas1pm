import 'server-only';
import { Refused } from './auth';
import { scriptVersion } from './google-script';

/** The web app in the band's Google account (google-script.ts), and what it said about itself. */
export type Google = { url: string; email: string; calendar: string; /** Of the script. The first one did not say. */ version?: number };

/** The script this panel hands out now is the one that runs at Google. */
export const upToDate = (g: Google) => (g.version ?? 1) >= scriptVersion;
const older = 'Google still runs an older version of the script. Paste the new one and save it, then choose Deploy, Manage deployments, the pencil, “New version”, and Deploy.';

/** Only an address of Google's own is ever called. */
export function scriptUrl(v: unknown) {
  const url = typeof v === 'string' ? v.trim().split(/[?#]/)[0] : '';
  if (/^https:\/\/script\.google\.com\/(macros|a\/macros\/[\w.-]+)\/s\/[\w-]{20,200}\/exec$/.test(url)) return url;
  throw new Refused(400, 'That is not the right link. Copy the one under “Web app”. It starts with https://script.google.com and ends in /exec.');
}

type Answer = { ok?: boolean; error?: string; detail?: string; version?: number; email?: string; calendar?: string; old?: boolean; calendars?: unknown; events?: unknown; gone?: unknown; hidden?: number };

export async function ask(url: string, key: string, action: 'hello' | 'mail' | 'gigs' | 'calendars' | 'find', data: object = {}): Promise<Answer> {
  let text = '';
  try {
    // Tests put their own server in Google's place.
    const to = process.env.GOOGLE_SCRIPT_ORIGIN ? url.replace('https://script.google.com', process.env.GOOGLE_SCRIPT_ORIGIN) : url;
    const res = await fetch(to, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, key, action }), signal: AbortSignal.timeout(50_000), cache: 'no-store' });
    text = await res.text();
  } catch (e) {
    console.error('Google script unreachable', (e as Error).name);
    throw new Refused(502, 'Google did not answer. Try again in a few minutes.');
  }
  let a: Answer;
  // Anything but the script's own answer is a page from Google: a sign-in page, or "not found".
  try { a = JSON.parse(text); } catch { throw new Refused(502, 'Google did not let the site in. In the script, check under Deploy that “Who has access” is set to “Anyone”, not “Anyone with Google account”.'); }
  if (a.ok) {
    if (action === 'hello' && (a.version ?? 0) < scriptVersion) throw new Refused(400, older);
    return a;
  }
  console.error('Google script refused', action, a.error);
  if (a.error === 'key') throw new Refused(502, 'The script has an old key in it. Copy the script again and deploy it anew.');
  if (a.error === 'old') throw new Refused(502, older);
  if (a.error === 'quota') throw new Refused(502, 'This Gmail account has sent its maximum for today. It works again tomorrow.');
  if (/permission|authori[sz]/i.test(a.detail ?? '')) throw new Refused(502, 'The script is missing a permission. Deploy it again, and tick every box when Google asks.');
  throw new Refused(502, `Google says: ${a.detail || 'something went wrong'}`);
}
