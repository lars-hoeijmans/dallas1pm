import { isTodo, type Content, type SectionKey } from '@/lib/content';
import type { IconName } from './Icon';

export type PageInfo = { slug: IconName; title: string; about: string; keys: SectionKey[]; at?: string };

/** The pages that edit the site, in the order the site shows them. `at` is the part the preview scrolls to. */
export const sitePages: PageInfo[] = [
  { slug: 'home', title: 'Top of the site', about: 'The first thing people see: the band photo and two buttons.', keys: ['hero'], at: 'top' },
  { slug: 'bio', title: 'Band bio', about: 'Who you are, in short texts people can switch between.', keys: ['bio'], at: 'bio' },
  { slug: 'line-up', title: 'Line-up', about: 'The band members, each with a photo.', keys: ['members'], at: 'bio' },
  { slug: 'video', title: 'Video', about: 'One live video, from YouTube, Vimeo or a file.', keys: ['video'], at: 'av' },
  { slug: 'music', title: 'Music', about: 'Songs people can play on the site.', keys: ['tracks'], at: 'av' },
  { slug: 'reviews', title: 'Reviews', about: 'What venues, festivals and the press say about you.', keys: ['reviews'], at: 'reviews' },
  { slug: 'downloads', title: 'Downloads', about: 'Logos, photos and documents for bookers and venues.', keys: ['downloads'], at: 'downloads' },
  { slug: 'contact', title: 'Contact & gig form', about: 'How people reach you, and what the gig request form asks.', keys: ['contact'], at: 'booking' },
  { slug: 'sharing', title: 'Google & sharing', about: 'How the site looks in Google, WhatsApp and on Facebook.', keys: ['general'] },
];
type Plain = { slug: IconName | ''; title: string; about: string; admin?: boolean };
export const otherPages: (Plain & { slug: IconName })[] = [
  { slug: 'calendars', title: 'Email & calendars', about: 'Who hears about gig requests, and the calendar the band shares.', admin: true },
  { slug: 'history', title: 'History', about: 'Every time someone publishes, the version before it is kept here.', admin: true },
  { slug: 'people', title: 'People', about: 'Everyone who can sign in here, and what they can do.', admin: true },
  { slug: 'account', title: 'My account', about: 'Your name and password.' },
];
const mainPages: Plain[] = [
  { slug: '', title: 'Overview', about: '' },
  { slug: 'gigs', title: 'Gigs', about: 'Requests from the site, and everything that is planned.' },
  { slug: 'statistics', title: 'Statistics', about: 'Who visits the site, and what they do there.' },
];
/** Any page of the panel by its address. The ones that edit the site are for admins. */
export const pageOf = (slug: string): Plain | undefined => [...mainPages, ...otherPages, ...sitePages.map((p) => ({ ...p, admin: true }))].find((p) => p.slug === slug);

const switches = { video: 'video', tracks: 'music', reviews: 'reviews', downloads: 'downloads' } as const;
type Switch = keyof typeof switches;

/** Pages with changes that are not on the site yet. On/off switches belong to the page they are on. */
export function changedPages(draft: Content, live: Content, dirty: SectionKey[]) {
  const on = new Set<string>(sitePages.filter((p) => p.keys.some((k) => dirty.includes(k))).map((p) => p.slug));
  for (const k of Object.keys(switches) as Switch[]) if (draft.show[k] !== live.show[k]) on.add(switches[k]);
  return sitePages.filter((p) => on.has(p.slug));
}

export const nameOfKey = (key: string) => (key === 'show' ? 'On/off switches' : sitePages.find((p) => p.keys.includes(key as SectionKey))?.title ?? key);

/** What still has to be filled in before the site is finished, per page. */
export function openTasks(c: Content): { slug: string; text: string }[] {
  const tasks: { slug: string; text: string }[] = [];
  const bio = c.bio.filter((b) => isTodo(b.text) || !b.text.trim());
  if (bio.length) tasks.push({ slug: 'bio', text: `Write ${bio.map((b) => `“${b.tab}”`).join(', ')}` });
  if (c.show.video && c.video.kind === 'none') tasks.push({ slug: 'video', text: 'Add a live video, or switch it off' });
  else if (c.show.video && [c.video.title, c.video.venue].some(isTodo)) tasks.push({ slug: 'video', text: 'Give the video a title and venue' });
  if (c.show.tracks && !c.tracks.some((t) => t.url)) tasks.push({ slug: 'music', text: 'Upload your first song, or switch music off' });
  const quotes = c.reviews.filter((r) => [r.quote, r.name, r.from].some(isTodo)).length;
  if (c.show.reviews && quotes) tasks.push({ slug: 'reviews', text: `Fill in ${quotes === 1 ? 'one review' : `${quotes} reviews`}, or remove ${quotes === 1 ? 'it' : 'them'}` });
  const files = c.show.downloads ? c.downloads.groups.flatMap((g) => g.items).filter((i) => !i.file) : [];
  if (files.length) tasks.push({ slug: 'downloads', text: `Add the file for ${files.map((f) => f.title || 'a download').join(', ')}` });
  const lines = (['name', 'phone', 'email'] as const).filter((k) => isTodo(c.contact[k]));
  if (lines.length) tasks.push({ slug: 'contact', text: `Fill in your contact ${lines.join(', ').replace(/, (\w+)$/, ' and $1')}` });
  return tasks;
}
