import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Gate from '@/components/admin/Gate';
import { anyUsers } from '@/lib/server/auth';
import { hasDatabase } from '@/lib/server/db';
import { storage } from '@/lib/server/files';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Set up' };

export default async function Setup() {
  if (hasDatabase && (await anyUsers())) redirect('/admin/login');
  const code = (process.env.ADMIN_SETUP_CODE ?? '').length >= 8;
  if (!hasDatabase || !code) {
    const steps = [
      { done: hasDatabase, text: 'Connect a Postgres database (Neon) to the project' },
      { done: storage !== 'none', text: 'Turn on Object Storage for that Neon database, for photos, music and files' },
      { done: code, text: 'Set ADMIN_SETUP_CODE to a code of at least 8 characters' },
    ];
    return (
      <div className="adm">
        <Gate title="Almost there" about="The admin panel needs a few things in the Vercel project first. Redeploy when they are done.">
          <ol className="steps">{steps.map((s) => <li key={s.text} className={s.done ? 'done' : ''}><i aria-hidden="true" />{s.text}{s.done && <span className="hide"> (done)</span>}</li>)}</ol>
        </Gate>
      </div>
    );
  }
  return (
    <div className="adm">
      <Gate title="Make the first account" about="This account is the admin: it can add the others." action="setup" button="Make the account" fields={[
        { name: 'code', label: 'Setup code', type: 'password', auto: 'off', hint: 'The ADMIN_SETUP_CODE from the Vercel project.' },
        { name: 'name', label: 'Your name', auto: 'name' },
        { name: 'email', label: 'Email address', type: 'email', auto: 'username' },
        { name: 'password', label: 'Choose a password', type: 'password', auto: 'new-password', hint: 'At least 10 characters. A few random words work well.' },
      ]} />
    </div>
  );
}
