import Shell from '@/components/admin/Shell';
import { AdminProvider } from '@/components/admin/store';
import { pageUser } from '@/lib/server/auth';
import { storage } from '@/lib/server/files';
import { latest, unreadBookings } from '@/lib/server/store';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await pageUser();
  const [{ id, content }, unread] = await Promise.all([latest(), unreadBookings()]);
  return <div className="adm"><AdminProvider me={me} storage={storage} live={content} id={id}><Shell unread={unread}>{children}</Shell></AdminProvider></div>;
}
