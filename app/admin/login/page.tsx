import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Gate from '@/components/admin/Gate';
import { anyUsers, currentUser } from '@/lib/server/auth';
import { hasDatabase } from '@/lib/server/db';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Sign in' };

export default async function Login() {
  if (!hasDatabase || !(await anyUsers())) redirect('/admin/setup');
  if (await currentUser()) redirect('/admin');
  return (
    <div className="adm">
      <Gate title="Sign in" action="login" button="Sign in" fields={[{ name: 'email', label: 'Email address', type: 'email', auto: 'username' }, { name: 'password', label: 'Password', type: 'password', auto: 'current-password' }]}>
        <p className="muted small">Forgot your password? An admin of the site can make you a new link under People.</p>
      </Gate>
    </div>
  );
}
