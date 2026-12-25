import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Editor from '@/components/admin/editors';
import { Account, Bookings, History, People } from '@/components/admin/manage';
import { sitePages } from '@/components/admin/pages';
import { pageUser } from '@/lib/server/auth';
import { db } from '@/lib/server/db';
import { bookings, versions } from '@/lib/server/store';

type Props = { params: Promise<{ page: string }> };

const others: Record<string, [string, string]> = {
  bookings: ['Bookings', 'Requests from the booking form on the site.'],
  history: ['History', 'Every time someone publishes, the version before it is kept here.'],
  people: ['People', 'Everyone who can change the site.'],
  account: ['My account', 'Your name and password.'],
};
const info = (slug: string) => {
  const p = sitePages.find((x) => x.slug === slug);
  return p ? [p.title, p.about] : Object.hasOwn(others, slug) ? others[slug] : null;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> { return { title: info((await params).page)?.[0] }; }

export default async function AdminPage({ params }: Props) {
  const { page } = await params;
  const me = await pageUser();
  const words = info(page);
  if (!words || (page === 'people' && me.role !== 'owner')) notFound();

  let body = <Editor slug={page} />;
  if (page === 'bookings') body = <Bookings rows={(await bookings()).map((b) => ({ ...b }))} />;
  if (page === 'history') body = <History rows={(await versions()).map((v) => ({ ...v }))} />;
  if (page === 'account') body = <Account />;
  if (page === 'people') {
    const sql = await db();
    const people = await sql<{ id: string; name: string; email: string; role: 'owner' | 'editor' }[]>`select id, name, email, role from users order by created_at`;
    const invites = await sql<{ email: string; name: string; at: string }[]>`select email, name, expires_at::text as at from links where kind = 'invite' and expires_at > now() order by expires_at`;
    body = <People people={people.map((p) => ({ ...p }))} invites={invites.map((v) => ({ ...v }))} />;
  }
  return <><header className="head"><h1>{words[0]}</h1><p>{words[1]}</p></header>{body}</>;
}
