import Overview from '@/components/admin/Overview';
import { pageUser } from '@/lib/server/auth';
import { unread } from '@/lib/server/gigs';

export default async function OverviewPage() {
  await pageUser();
  return <Overview unread={await unread()} />;
}
