// What can be uploaded, and how large. The panel and the server both go by this list.
export type Kind = 'image' | 'audio' | 'video' | 'file';
type Rule = { type: string; mb: number };

const rule = (type: string, mb: number): Rule => ({ type, mb });
const videos = { mp4: rule('video/mp4', 100), webm: rule('video/webm', 100), mov: rule('video/quicktime', 100) };

const allowed: Record<Kind, Record<string, Rule>> = {
  // Pictures on the site itself, after the panel has made them small. JPG is for the link preview.
  image: { webp: rule('image/webp', 10), jpg: rule('image/jpeg', 10) },
  audio: { mp3: rule('audio/mpeg', 100), m4a: rule('audio/mp4', 100), wav: rule('audio/wav', 100), ogg: rule('audio/ogg', 100), flac: rule('audio/flac', 100) },
  video: videos,
  // Downloads, kept exactly as they were added.
  file: {
    jpg: rule('image/jpeg', 15), jpeg: rule('image/jpeg', 15), png: rule('image/png', 15), webp: rule('image/webp', 15), svg: rule('image/svg+xml', 15),
    ...videos, pdf: rule('application/pdf', 50), mp3: rule('audio/mpeg', 50),
  },
};

export const ending = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? '';
export const ruleFor = (kind: Kind, name: string): Rule | undefined => (Object.hasOwn(allowed[kind], ending(name)) ? allowed[kind][ending(name)] : undefined);
export const endings = (kind: Kind) => Object.keys(allowed[kind]);
