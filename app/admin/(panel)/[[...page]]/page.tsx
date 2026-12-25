import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { pageOf } from '@/components/admin/pages';
import { pageUser } from '@/lib/server/auth';

type Props = { params: Promise<{ page?: string[] }> };
const slugOf = async ({ params }: Props) => ((await params).page ?? []).join('/');

export async function generateMetadata(props: Props): Promise<Metadata> { return { title: pageOf(await slugOf(props))?.title }; }

/** The panel draws its own pages, from data it already has. This only checks the address someone arrives at. */
export default async function AdminPage(props: Props) {
  const page = pageOf(await slugOf(props));
  const me = await pageUser();
  if (!page || (page.admin && me.role !== 'admin')) redirect('/admin');
  return null;
}
