import type { Metadata } from 'next';
import Gate from '@/components/admin/Gate';
import { hashToken } from '@/lib/server/auth';
import { db, hasDatabase } from '@/lib/server/db';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Welcome', referrer: 'no-referrer' };

async function find(token: string) {
  const sql = await db();
  const [link] = await sql`select kind, name, email, role from links where token = ${hashToken(token)} and expires_at > now()`;
  return link;
}

export default async function Join({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = hasDatabase ? await find(token) : null;
  if (!link) return <div className="adm"><Gate title="This link no longer works" about="It was already used, or it is older than a week. Ask the person who sent it for a new one."><a className="btn full" href="/admin/login">Go to sign in</a></Gate></div>;
  const reset = link.kind === 'reset';
  return (
    <div className="adm">
      <Gate title={reset ? 'Choose a new password' : link.name ? `Welcome, ${link.name}` : 'Welcome to the band’s panel'} about={reset ? undefined : link.role === 'admin' ? 'Make your account, and you can start changing the site.' : 'Make your account, and you can see the gigs and how the site is doing.'} action="join" button={reset ? 'Save and sign in' : 'Make my account'} extra={{ token }} fields={[
        { name: 'email', label: 'You sign in with', type: 'email', auto: 'username', value: link.email, fixed: true },
        ...(reset ? [] : [{ name: 'name', label: 'Your name', auto: 'name', value: link.name, hint: 'This is how the others see you.' }]),
        { name: 'password', label: 'Choose a password', type: 'password', auto: 'new-password', hint: 'At least 10 characters. A few random words work well.' },
      ]} />
    </div>
  );
}
