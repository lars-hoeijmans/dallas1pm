// Everything on the site that can be changed in the admin panel: its shape, its limits and its first version.
// Text in [square brackets] is still to be filled in.

export type Img = { url: string; w: number; h: number };
export type FileRef = { url: string; name: string; size: number; type: string };
export type Member = { id: string; name: string; role: string; photo: Img; alt: string };
export type Track = { id: string; title: string; url: string; seconds: number; peaks: number[] };
export type Review = { id: string; quote: string; name: string; from: string };
export type Item = { id: string; title: string; about: string; file: FileRef | null; preview: Img | null; fit: 'contain' | 'cover' };
export type Group = { id: string; name: string; look: 'cards' | 'list'; items: Item[] };
export type Video = { title: string; venue: string; kind: 'none' | 'file' | 'link'; url: string; seconds: number; poster: Img | null };

export type Content = {
  hero: { photo: Img; alt: string; book: string; watch: string };
  bio: { id: string; tab: string; text: string }[];
  members: Member[];
  video: Video;
  tracks: Track[];
  reviews: Review[];
  downloads: { intro: string; groups: Group[] };
  contact: { heading: string; name: string; phone: string; email: string; kinds: string[] };
  general: { title: string; description: string; share: Img; disclaimer: string };
  show: { video: boolean; tracks: boolean; reviews: boolean; downloads: boolean };
};
export type SectionKey = keyof Content;

export const crestAlt = 'Dallas 1pm, Dutch Saxon Tribute. Come Crusader let the battle commence';

const img = (url: string, w: number, h: number): Img => ({ url, w, h });
const item = (id: string, title: string, about: string): Item => ({ id, title, about, file: null, preview: null, fit: 'cover' });

/** What is in the technical rider so far: the stage. */
export const rider: Item = { ...item('rider', 'Technical rider', 'Stage layout, power and monitors'), file: { url: '/downloads/dallas-1pm-technical-rider.pdf', name: 'dallas-1pm-technical-rider.pdf', size: 386833, type: 'application/pdf' } };

export const defaults: Content = {
  hero: { photo: img('/images/band-stage.webp', 1254, 850), alt: 'Dallas 1pm live on stage: singer, two guitarists, bassist and drummer', book: 'Request a gig', watch: 'Watch' },
  bio: [
    { id: 'band', tab: 'The band', text: 'Since 2019, Dallas 1pm has been bringing the unmistakable sound, energy and raw power of Saxon to stages across the Netherlands, Belgium and Germany.\n\nDriven by a genuine passion for the New Wave of British Heavy Metal, the band goes from the thunderous riffs of Heavy Metal Thunder and Power and the Glory to timeless classics such as Wheels of Steel, Denim and Leather, Princess of the Night and, of course, Dallas 1 PM.' },
    { id: 'mission', tab: 'The show', text: 'An energetic live show packed with iconic riffs, powerful choruses and uncompromising heavy metal. It captures the sound, the look and the attitude of an era forged from steel, leather and blistering guitars.\n\nThe band even brings its own, slightly more compact version of the iconic Saxon Eagle.\n\nNo frills. No compromises. Just pure Saxon, turned up to eleven!' },
    { id: 'live', tab: 'Highlights', text: 'Dallas 1pm has made a name for itself on the European tribute scene.\n\nA major highlight was Das Oktober Metal Fest in Eindhoven, on a bill with Death Angel, Anvil, Satan, Skyclad and Finntroll.\n\nWhen Saxon themselves were unable to perform at that festival, Dallas 1pm had the honour of stepping in for them.' },
  ],
  members: [
    { id: 'walter', name: 'Walter', role: 'Vocals', photo: img('/images/member-vocals.jpg', 920, 1150), alt: 'Walter, the singer with long hair and a patched denim vest, singing into a microphone' },
    { id: 'abel', name: 'Abel', role: 'Guitar', photo: img('/images/member-guitar-1.jpg', 920, 1150), alt: 'Guitarist in a skull T-shirt playing a black electric guitar' },
    { id: 'do', name: 'Do', role: 'Guitar', photo: img('/images/member-guitar-2.jpg', 920, 1150), alt: 'Guitarist with dark curly hair playing a white electric guitar' },
    { id: 'marcel', name: 'Marcel', role: 'Bass', photo: img('/images/member-bass.jpg', 920, 1150), alt: 'Bassist playing a sunburst bass in front of the Dallas 1pm banner' },
    { id: 'tom', name: 'Tom', role: 'Drums', photo: img('/images/member-drums.jpg', 920, 1150), alt: 'Long-haired drummer behind the kit' },
  ],
  video: { title: '[Live video title]', venue: '[Venue, year]', kind: 'none', url: '', seconds: 214, poster: null },
  tracks: [1, 2, 3, 4].map((n) => ({ id: `t${n}`, title: `[Track title ${n}]`, url: '', seconds: 0, peaks: [] })),
  reviews: [
    { id: 'r1', quote: '[Quote from a venue owner or booker]', name: '[Name]', from: '[Venue, city]' },
    { id: 'r2', quote: '[Quote from a festival organiser]', name: '[Name]', from: '[Festival, year]' },
    { id: 'r3', quote: '[Quote from the press]', name: '[Name]', from: '[Publication, date]' },
  ],
  downloads: {
    intro: 'Everything you need to announce and stage the show.',
    groups: [
      { id: 'branding', name: 'Branding', look: 'cards', items: [
        { id: 'logo', title: 'Full logo', about: 'PNG, transparent, 1458 × 902', file: { url: '/downloads/dallas-1pm-logo-full.png', name: 'dallas-1pm-logo-full.png', size: 1949378, type: 'image/png' }, preview: img('/images/crest.webp', 1458, 902), fit: 'contain' },
        { id: 'wordmark', title: 'Wordmark', about: 'PNG', file: { url: '/downloads/dallas-1pm-wordmark.png', name: 'dallas-1pm-wordmark.png', size: 1743983, type: 'image/png' }, preview: img('/images/wordmark.webp', 1458, 599), fit: 'contain' },
        { id: 'photo', title: 'Press photo', about: 'JPG', file: { url: '/downloads/dallas-1pm-press-photo.jpg', name: 'dallas-1pm-press-photo.jpg', size: 640000, type: 'image/jpeg' }, preview: img('/images/press-live.jpg', 1254, 1254), fit: 'cover' },
      ] },
      { id: 'music', name: 'Music', look: 'list', items: [item('demo', 'Demo tracks', 'For radio and promotion'), item('poster', 'Poster & promo text', 'For your event page')] },
      { id: 'technical', name: 'Technical', look: 'list', items: [rider, item('plan', 'Stage plan', 'Positions, power, monitors')] },
    ],
  },
  contact: { heading: 'Bring the band to your stage', name: '[Contact name]', phone: '[Phone number]', email: '[Email address]', kinds: ['Club', 'Festival', 'Theatre', 'Private event'] },
  general: {
    title: 'Dallas 1pm, Dutch Saxon Tribute',
    description: 'The Dutch Saxon tribute, on stage since 2019 in the Netherlands, Belgium and Germany. Watch, listen, download the press kit and request a gig.',
    share: img('/images/share.jpg', 1200, 630),
    disclaimer: 'Dallas 1pm is a tribute act and is not affiliated with Saxon.',
  },
  show: { video: true, tracks: true, reviews: true, downloads: true },
};

/** Still a [placeholder], to be filled in. */
export const isTodo = (s: string) => /^\[[^]*\]$/.test(s.trim());

/** The embed address for a YouTube or Vimeo link, or null when it is neither. */
export function embedOf(link: string): string | null {
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? parts[0] : ['shorts', 'live', 'embed'].includes(parts[0]) ? parts[1] : u.searchParams.get('v');
    return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1` : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const [id, hash] = parts[0] === 'video' ? [parts[1], u.searchParams.get('h')] : [parts[0], parts[1] ?? u.searchParams.get('h')];
    if (!id || !/^\d+$/.test(id)) return null;
    return `https://player.vimeo.com/video/${id}?autoplay=1&playsinline=1&dnt=1${hash && /^\w+$/.test(hash) ? `&h=${hash}` : ''}`;
  }
  return null;
}

/** Files may only come from this site or its own file storage. */
export const ownFile = (url: string) => /^\/(images|downloads|media)\/[\w./%-]+$/.test(url) && !url.includes('..');

/** Once one track has audio, the ones without it stay off the site. */
export const playable = (c: Content) => (c.tracks.some((t) => t.url) ? c.tracks.filter((t) => t.url) : c.tracks);

/** What the site shows, after the on/off switches and anything left empty. */
export function visible(c: Content) {
  const tracks = c.show.tracks ? playable(c) : [];
  const groups = c.show.downloads ? c.downloads.groups.filter((g) => g.items.length) : [];
  return { video: c.show.video, tracks, av: c.show.video || tracks.length > 0, reviews: c.show.reviews ? c.reviews : [], groups };
}

// Reading saved or submitted content: every field is checked, trimmed to its limit, or falls back.
type Loose = Record<string, unknown>;
const obj = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? v as Loose : {});
const text = (v: unknown, max: number, back = '') => (typeof v === 'string' ? v.replace(/\r/g, '').slice(0, max) : back);
const line = (v: unknown, max: number, back = '') => text(v, max, back).replace(/\s*\n\s*/g, ' ');
const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), max) : 0);
const list = <T,>(v: unknown, max: number, one: (o: Loose, i: number) => T): T[] => (Array.isArray(v) ? v.slice(0, max).map((o, i) => one(obj(o), i)) : []);
const ident = (v: unknown, i: number) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : `n${i}`);
const url = (v: unknown) => (typeof v === 'string' && v.length < 600 && ownFile(v) ? v : '');
function image(v: unknown): Img | null {
  const o = obj(v);
  const u = url(o.url);
  return u ? { url: u, w: Math.round(num(o.w, 20000)) || 1200, h: Math.round(num(o.h, 20000)) || 1200 } : null;
}
function fileRef(v: unknown): FileRef | null {
  const o = obj(v);
  const u = url(o.url);
  return u ? { url: u, name: line(o.name, 160) || 'file', size: Math.round(num(o.size, 1e12)), type: line(o.type, 100) } : null;
}
const unique = <T extends { id: string }>(items: T[]) => {
  const seen = new Set<string>();
  return items.map((it, i) => { const id = seen.has(it.id) ? `${it.id}-${i}` : it.id; seen.add(id); return { ...it, id }; });
};

const readers: { [K in SectionKey]: (v: unknown) => Content[K] } = {
  hero(v) { const o = obj(v), d = defaults.hero; return { photo: image(o.photo) ?? d.photo, alt: line(o.alt, 200, d.alt), book: line(o.book, 24).replace(/^Booking & contact$/, '') || d.book, watch: line(o.watch, 14) || d.watch }; },
  // A text that was saved while it was still a [placeholder] gets the real one.
  bio: (v) => unique(list(v, 4, (o, i) => { const b = { id: ident(o.id, i), tab: line(o.tab, 24), text: text(o.text, 1500) }; return (isTodo(b.text) && defaults.bio.find((d) => d.id === b.id)) || b; })),
  members: (v) => unique(list(v, 8, (o, i) => ({ id: ident(o.id, i), name: line(o.name, 24), role: line(o.role, 40), photo: image(o.photo) ?? img('/images/char.webp', 700, 700), alt: line(o.alt, 200) }))),
  video(v) {
    const o = obj(v);
    const link = line(o.url, 400);
    const kind = o.kind === 'file' && url(o.url) ? 'file' : o.kind === 'link' && embedOf(link) ? 'link' : 'none';
    return { title: line(o.title, 70), venue: line(o.venue, 70), kind, url: kind === 'none' ? '' : link, seconds: num(o.seconds, 86400) || defaults.video.seconds, poster: image(o.poster) };
  },
  tracks: (v) => unique(list(v, 20, (o, i) => ({ id: ident(o.id, i), title: line(o.title, 60), url: url(o.url), seconds: num(o.seconds, 86400), peaks: Array.isArray(o.peaks) ? o.peaks.slice(0, 50).map((p) => Math.round(num(p, 100))) : [] }))),
  reviews: (v) => unique(list(v, 12, (o, i) => ({ id: ident(o.id, i), quote: text(o.quote, 220), name: line(o.name, 50), from: line(o.from, 70) }))),
  downloads(v) {
    const o = obj(v);
    return {
      intro: line(o.intro, 160),
      groups: unique(list(o.groups, 4, (g, i) => ({
        id: ident(g.id, i), name: line(g.name, 18), look: g.look === 'cards' ? 'cards' as const : 'list' as const,
        items: unique(list(g.items, 24, (f, j) => ({ id: ident(f.id, j), title: line(f.title, 50), about: line(f.about, 80), file: fileRef(f.file), preview: image(f.preview), fit: f.fit === 'contain' ? 'contain' as const : 'cover' as const }))),
      }))),
    };
  },
  contact(v) {
    const o = obj(v), d = defaults.contact;
    const kinds = Array.isArray(o.kinds) ? [...new Set(o.kinds.map((k) => line(k, 28).trim()).filter(Boolean))].slice(0, 8) : d.kinds;
    return { heading: text(o.heading, 60).replace(/\s+/g, ' ').trim() || d.heading, name: line(o.name, 60), phone: line(o.phone, 30), email: line(o.email, 100), kinds };
  },
  general(v) { const o = obj(v), d = defaults.general; return { title: line(o.title, 80) || d.title, description: line(o.description, 200).replace(/^Dallas 1pm is a Dutch tribute to Saxon\. Watch.*$/, '') || d.description, share: image(o.share) ?? d.share, disclaimer: line(o.disclaimer, 160) }; },
  show(v) { const o = obj(v); return { video: o.video !== false, tracks: o.tracks !== false, reviews: o.reviews !== false, downloads: o.downloads !== false }; },
};
export const sectionKeys = Object.keys(readers) as SectionKey[];

/** Turn anything into complete, safe content. Missing parts come from the first version. */
export function readContent(raw: unknown): Content {
  const o = obj(raw);
  return Object.fromEntries(sectionKeys.map((k) => [k, k in o ? readers[k](o[k]) : defaults[k]])) as Content;
}

/** Every file address used in a piece of content. */
export const filesIn = (value: unknown): string[] => {
  if (typeof value === 'string') return ownFile(value) ? [value] : [];
  if (value && typeof value === 'object') return Object.values(value).flatMap(filesIn);
  return [];
};
