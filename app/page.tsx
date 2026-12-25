import type { Metadata } from 'next';
import Site from '@/components/Site';
import Count from '@/components/shared/Count';
import { ContentProvider } from '@/lib/ContentContext';
import { taken } from '@/lib/server/gigs';
import { siteContent } from '@/lib/server/store';

// Built ahead of time and rebuilt on publish and when a gig changes. The timer is a safety net.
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
  const [content, days] = await Promise.all([siteContent(), taken()]);
  return <ContentProvider content={content} taken={days}><Site /><Count /></ContentProvider>;
}
