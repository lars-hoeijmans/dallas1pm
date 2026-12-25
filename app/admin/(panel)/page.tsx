import Overview from '@/components/admin/Overview';
import { pageUser } from '@/lib/server/auth';
import { unreadBookings } from '@/lib/server/store';

export default async function OverviewPage() {
  await pageUser();
  return <Overview unread={await unreadBookings()} />;
}
