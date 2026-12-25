import type { Metadata } from 'next';
import Site from '@/components/Site';
import { ContentProvider } from '@/lib/ContentContext';
import { siteContent } from '@/lib/server/store';

// Built ahead of time and rebuilt on publish. The timer is a safety net.
export const dynamic = 'force-static';
export const revalidate = 600;

export async function generateMetadata(): Promise<Metadata> {
  const { title, description, share } = (await siteContent()).general;
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', images: [{ url: share.url, width: share.w, height: share.h, alt: 'Dallas 1pm' }] },
    twitter: { card: 'summary_large_image' },
  };
}

export default async function Page() {
  return <ContentProvider content={await siteContent()}><Site /></ContentProvider>;
}
