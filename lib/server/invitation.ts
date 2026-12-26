import 'server-only';
import { dayInWords, today } from '../gigs';
import type { Role } from './auth';
import { plus } from './calendar';

/** The email someone gets when an admin adds them. The link is all they need: there is no password in it. */
export function invitation({ by, role, link, panel }: { by: string; role: Role; link: string; panel: string }) {
  const last = dayInWords(plus(today(), 6)).replace(/ \d+$/, '');
  return {
    subject: 'Your access to the Dallas 1pm panel',
    text: `Hi,

${by} gave you access to the panel of Dallas 1pm. ${role === 'admin' ? 'You can change the website there, plan gigs and add people.' : 'You can see the gigs there, and how the website is doing.'}

Make your account with this link. You fill in your name and choose your own password:
${link}

The link works once, up to and including ${last}. It is only for you, so do not pass it on.

From then on you sign in with this email address and your password at:
${panel}

Did you not expect this? Then you can ignore this email.`,
  };
}
