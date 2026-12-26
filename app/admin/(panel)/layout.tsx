import { cookies } from 'next/headers';
import { foldCookie } from '@/components/admin/pages';
import Shell from '@/components/admin/Shell';
import { AdminProvider } from '@/components/admin/store';
import { pageUser } from '@/lib/server/auth';
import { storage } from '@/lib/server/files';
import { panelData } from '@/lib/server/panel';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const first = await panelData(await pageUser());
  const folded = (await cookies()).get(foldCookie)?.value ?? 'settings';
  return <div className="adm"><AdminProvider first={first} storage={storage}><Shell folded={folded.split('.')} />{children}</AdminProvider></div>;
}
