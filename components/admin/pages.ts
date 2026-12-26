import type { Content, SectionKey } from '@/lib/content';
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
type Page = Plain & { slug: IconName };
export const settingPages: Page[] = [
  { slug: 'calendars', title: 'Email & calendars', about: 'Who hears about gig requests, and the calendar the band shares.', admin: true },
  { slug: 'history', title: 'History', about: 'Every time someone publishes, the version before it is kept here.', admin: true },
  { slug: 'people', title: 'People', about: 'Everyone who can sign in here, and what they can do.', admin: true },
];
const mainPages: Plain[] = [
  { slug: '', title: 'Dashboard', about: '' },
  { slug: 'gigs', title: 'Gigs', about: 'Requests from the site, and everything that is planned.' },
  { slug: 'statistics', title: 'Statistics', about: 'Who visits the site, and what they do there.' },
  { slug: 'account', title: 'My account', about: 'Your name and password.' },
];
/** Any page of the panel by its address. The ones that edit the site are for admins. */
export const pageOf = (slug: string): Plain | undefined => [...mainPages, ...settingPages, ...sitePages.map((p) => ({ ...p, admin: true }))].find((p) => p.slug === slug);

const switches = { video: 'video', tracks: 'music', reviews: 'reviews', downloads: 'downloads' } as const;
type Switch = keyof typeof switches;

/** Pages with changes that are not on the site yet. On/off switches belong to the page they are on. */
export function changedPages(draft: Content, live: Content, dirty: SectionKey[]) {
  const on = new Set<string>(sitePages.filter((p) => p.keys.some((k) => dirty.includes(k))).map((p) => p.slug));
  for (const k of Object.keys(switches) as Switch[]) if (draft.show[k] !== live.show[k]) on.add(switches[k]);
  return sitePages.filter((p) => on.has(p.slug));
}

const nameOfKey = (key: string) => (key === 'show' ? 'On/off switches' : sitePages.find((p) => p.keys.includes(key as SectionKey))?.title ?? key);

/** Which parts of the site a published version changed, in words. */
export const whatChanged = (keys: string[]) => (keys.length > 7 ? 'the whole site' : keys.map(nameOfKey).join(', '));

export const roleNames = { admin: 'Admin', member: 'Band member' } as const;

/** The two parts of the menu that fold. */
export const groups = { site: { title: 'Website', pages: sitePages as Page[] }, settings: { title: 'Settings', pages: settingPages } } as const;
export type Group = keyof typeof groups;
export const groupOf = (slug: string) => (Object.keys(groups) as Group[]).find((g) => groups[g].pages.some((p) => p.slug === slug));
/** Remembers which parts are folded, so the server can draw the menu that way at once. */
export const foldCookie = 'd1pm-folded';
