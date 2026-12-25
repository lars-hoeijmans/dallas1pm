'use client';

import { useState } from 'react';
import { embedOf, type Content, type Group, type Item, type Member, type Review, type Track } from '@/lib/content';
import { fmt } from '@/lib/util';
import { Card, freshId, List, Photo, Picker, Switch, Text, useUpload } from './fields';
import { Icon } from './Icon';
import { useAdmin } from './store';
import { put, putImage, readAudio, readVideo, sizeOf } from './upload';
import { ruleFor } from '@/lib/uploads';

/** A section of the draft, and a way to change part of it. */
function useSection<K extends 'hero' | 'video' | 'contact' | 'general' | 'downloads'>(key: K) {
  const { draft, set } = useAdmin();
  return [draft[key], (part: Partial<Content[K]>) => set(key, (old) => ({ ...old, ...part }))] as const;
}

function Shown({ what, label }: { what: keyof Content['show']; label: string }) {
  const { draft, set } = useAdmin();
  return <Card><Switch label={label} hint={draft.show[what] ? 'Visitors can see this part.' : 'Hidden. Everything you filled in is kept.'} on={draft.show[what]} onChange={(on) => set('show', (s) => ({ ...s, [what]: on }))} /></Card>;
}

function Home() {
  const [hero, change] = useSection('hero');
  return (
    <>
      <Card title="Band photo">
        <Photo label="Photo" value={hero.photo} width={2000} checkCutout onChange={(photo) => photo && change({ photo })} hint={<>Use a <b>cut-out</b>: a PNG of the band with the background removed, cropped close around you. The smoke then drifts behind and around the band. A free tool such as remove.bg can cut you out.</>} />
        <Text label="What is in the photo?" value={hero.alt} max={200} onChange={(alt) => change({ alt })} hint="Read aloud to people who cannot see the photo, and used by Google." />
      </Card>
      <Card title="Buttons">
        <div className="two-up">
          <Text label="Red button" value={hero.book} max={24} onChange={(book) => change({ book })} hint="Opens the gig request form." />
          <Text label="Dark button" value={hero.watch} max={14} onChange={(watch) => change({ watch })} hint="Starts the video." />
        </div>
      </Card>
    </>
  );
}

function Bio() {
  const { draft, set } = useAdmin();
  return (
    <Card>
      <List items={draft.bio} onChange={(v) => set('bio', v)} max={4} noun="Text" name={(b) => b.tab} add="Add a text" make={() => ({ id: freshId(), tab: '', text: '' })}>
        {(b, change) => (
          <>
            <Text label="Tab name" value={b.tab} max={24} example="The band" onChange={(tab) => change({ tab })} />
            <Text label="Text" value={b.text} max={1500} rows={6} hint="An empty line starts a new paragraph." onChange={(text) => change({ text })} />
          </>
        )}
      </List>
    </Card>
  );
}

function LineUp() {
  const { draft, set } = useAdmin();
  return (
    <Card>
      <List<Member> items={draft.members} onChange={(v) => set('members', v)} max={8} noun="Band member" name={(m) => m.name} add="Add a band member" make={() => ({ id: freshId(), name: '', role: '', alt: '', photo: { url: '/images/char.webp', w: 700, h: 700 } })}>
        {(m, change) => (
          <div className="with-photo">
            <Photo label="Photo" value={m.photo.url === '/images/char.webp' ? null : m.photo} shape={4 / 5} width={1000} onChange={(photo) => photo && change({ photo, alt: '' })} />
            <div>
              <Text label="Name" value={m.name} max={24} onChange={(name) => change({ name })} />
              <Text label="Plays" value={m.role} max={40} example="Guitar" onChange={(role) => change({ role })} />
            </div>
          </div>
        )}
      </List>
    </Card>
  );
}

function VideoPage() {
  const { storage } = useAdmin();
  const [video, change] = useSection('video');
  const [link, setLink] = useState(video.kind === 'link' ? video.url : '');
  const [way, setWay] = useState<'link' | 'file'>(video.kind === 'file' ? 'file' : 'link');
  const up = useUpload();
  const good = link.trim() ? embedOf(link) : null;

  const typed = (v: string) => {
    setLink(v);
    if (embedOf(v)) change({ kind: 'link', url: v.trim() });
    else if (!v.trim() && video.kind === 'link') change({ kind: 'none', url: '' });
  };
  const upload = (file: File) => up.run(async (progress, signal) => {
    const { seconds, still } = await readVideo(file);
    const url = await put(storage, 'video', file, file.name, progress, signal);
    const poster = still ? await putImage(storage, still, 'still.jpg').then(({ url: u, w, h }) => ({ url: u, w, h })).catch(() => null) : null;
    setLink('');
    change({ kind: 'file', url, seconds, ...(poster && { poster }) });
  });

  return (
    <>
      <Shown what="video" label="Show the video on the site" />
      <Card title="The video">
        <div className="choice" role="group" aria-label="Where the video comes from">
          <button type="button" aria-pressed={way === 'link'} onClick={() => setWay('link')}>YouTube or Vimeo</button>
          <button type="button" aria-pressed={way === 'file'} onClick={() => setWay('file')}>Upload a file</button>
        </div>
        {way === 'link' ? (
          <>
            <Text label="Link to the video" type="url" value={link} max={400} example="https://www.youtube.com/watch?v=…" onChange={typed} hint={link.trim() && !good ? <span className="wrong">This is not a YouTube or Vimeo link yet. Copy it from the Share button of the video.</span> : good ? <span className="right"><Icon name="check" size={16} /> Found it.</span> : 'The best choice for most videos: it starts fast everywhere and costs no storage.'} />
            {good && <iframe className="clip" src={good.replace('autoplay=1&', '')} title="Your video" allow="encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />}
          </>
        ) : (
          <div className="field">
            {video.kind === 'file' && <video className="clip" src={video.url} controls playsInline preload="metadata" />}
            <Picker kind="video" big={video.kind !== 'file'} onFile={upload} busy={up.busy} percent={up.percent} onCancel={up.cancel}>{video.kind === 'file' ? 'Replace the video' : 'Choose a video or drop it here'}</Picker>
            <small>MP4 works everywhere, up to 100 MB. Film straight from an iPhone (.mov) does not play on every device, so export it as MP4 or use YouTube. Long videos use up storage quickly.</small>
          </div>
        )}
      </Card>
      <Card title="Words and picture">
        <Text label="Title" value={video.title} max={70} onChange={(title) => change({ title })} />
        <Text label="Venue and year" value={video.venue} max={70} onChange={(venue) => change({ venue })} />
        <Photo label="Picture before it plays" value={video.poster} width={1600} shape={16 / 9} clear="Use the band photo" onChange={(poster) => change({ poster })} hint="Without one, the band photo from the top of the site is used." />
      </Card>
    </>
  );
}

function Song({ t, change }: { t: Track; change: (p: Partial<Track>) => void }) {
  const { storage } = useAdmin();
  const up = useUpload();
  const upload = (file: File) => up.run(async (progress, signal) => {
    const { seconds, peaks } = await readAudio(file);
    const url = await put(storage, 'audio', file, file.name, progress, signal);
    const from = file.name.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 60);
    change({ url, seconds, peaks, ...((!t.title || t.title.startsWith('[')) && { title: from }) });
  });
  return (
    <>
      <Text label="Song title" value={t.title} max={60} onChange={(title) => change({ title })} />
      <div className="field">
        <span className="label">Audio {t.url && <span className="muted">{fmt(t.seconds)}</span>}</span>
        {t.url && <audio controls preload="none" src={t.url} />}
        <Picker kind="audio" onFile={upload} busy={up.busy} percent={up.percent} onCancel={up.cancel}>{t.url ? 'Replace the audio' : 'Add the audio'}</Picker>
      </div>
    </>
  );
}

function Music() {
  const { draft, set } = useAdmin();
  const some = draft.tracks.some((t) => t.url);
  const missing = draft.tracks.filter((t) => !t.url).length;
  return (
    <>
      <Shown what="tracks" label="Show the songs on the site" />
      <Card about="MP3 is best." title="Songs">
        {some && missing > 0 && <p className="note">{missing === 1 ? 'One song has' : `${missing} songs have`} no audio yet. {missing === 1 ? 'It stays' : 'They stay'} off the site until you add it.</p>}
        <List<Track> items={draft.tracks} onChange={(v) => set('tracks', v)} max={20} noun="Song" name={(t) => t.title} add="Add a song" make={() => ({ id: freshId(), title: '', url: '', seconds: 0, peaks: [] })}>
          {(t, change) => <Song t={t} change={change} />}
        </List>
      </Card>
    </>
  );
}

function Reviews() {
  const { draft, set } = useAdmin();
  return (
    <>
      <Shown what="reviews" label="Show the reviews on the site" />
      <Card>
        <List<Review> items={draft.reviews} onChange={(v) => set('reviews', v)} max={12} noun="Review" name={(r) => r.name} add="Add a review" make={() => ({ id: freshId(), quote: '', name: '', from: '' })}>
          {(r, change) => (
            <>
              <Text label="What they said" value={r.quote} max={220} rows={3} onChange={(quote) => change({ quote })} hint="Short quotes look best: one or two sentences." />
              <div className="two-up">
                <Text label="Who said it" value={r.name} max={50} onChange={(name) => change({ name })} />
                <Text label="Where they are from" value={r.from} max={70} onChange={(from) => change({ from })} />
              </div>
            </>
          )}
        </List>
      </Card>
    </>
  );
}

function FileItem({ item, cards, change }: { item: Item; cards: boolean; change: (p: Partial<Item>) => void }) {
  const { storage } = useAdmin();
  const up = useUpload();
  const upload = (file: File) => up.run(async (progress, signal) => {
    const type = ruleFor('file', file.name)?.type ?? '';
    const picture = type.startsWith('image/');
    const url = await put(storage, 'file', file, file.name, (p) => progress(picture ? p * 0.8 : p), signal);
    const part: Partial<Item> = { file: { url, name: file.name, size: file.size, type } };
    // Visitors download the original; the site shows a smaller copy.
    if (picture) { const { alpha, ...preview } = await putImage(storage, file, file.name, (p) => progress(80 + p * 0.2), 1400); part.preview = preview; part.fit = alpha ? 'contain' : 'cover'; } else part.preview = null;
    if (!item.title) part.title = file.name.replace(/\.[^.]*$/, '').replace(/[_-]+/g, ' ').slice(0, 50);
    if (!item.about || /^(PNG|JPG|WEBP|SVG|PDF|MP3|MP4|MOV|WEBM)\b/.test(item.about)) part.about = `${(/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? '').toUpperCase().replace('JPEG', 'JPG')}, ${sizeOf(file.size)}`;
    change(part);
  });
  return (
    <div className={cards && item.preview ? 'with-photo' : ''}>
      {cards && item.preview && <div className={`thumb file-thumb ${item.fit}`}><img src={item.preview.url} alt="" /></div>}
      <div>
        <div className="two-up">
          <Text label="Name" value={item.title} max={50} onChange={(title) => change({ title })} />
          <Text label="Short note" value={item.about} max={80} onChange={(about) => change({ about })} />
        </div>
        <div className="field">
          {item.file ? <p className="fileline"><Icon name="file" size={20} /><a href={item.file.url} target="_blank" rel="noreferrer">{item.file.name}</a><span className="muted">{sizeOf(item.file.size)}</span></p> : <p className="note">No file yet. The site says “Coming soon”.</p>}
          <Picker kind="file" onFile={upload} busy={up.busy} percent={up.percent} onCancel={up.cancel}>{item.file ? 'Replace the file' : 'Add the file'}</Picker>
        </div>
      </div>
    </div>
  );
}

function Downloads() {
  const [downloads, change] = useSection('downloads');
  const [open, setOpen] = useState(0);
  const { set } = useAdmin();
  const group = downloads.groups[open];
  const edit = (part: Partial<Group>) => set('downloads', (d) => ({ ...d, groups: d.groups.map((g) => (g.id === group.id ? { ...g, ...part } : g)) }));
  return (
    <>
      <Shown what="downloads" label="Show the downloads on the site" />
      <Card>
        <div className="choice" role="group" aria-label="Group">{downloads.groups.map((g, i) => <button key={g.id} type="button" aria-pressed={open === i} onClick={() => setOpen(i)}>{g.name || `Group ${i + 1}`} <span className="muted">{g.items.length}</span></button>)}</div>
        <Text key={group.id} label="Name of this group" value={group.name} max={18} onChange={(name) => edit({ name })} hint={group.look === 'cards' ? 'Shown as pictures. The first one is the largest.' : 'Shown as a list of files. An empty group is not shown.'} />
        <small>Photos (JPG, PNG, WebP) and SVG can be up to 15 MB, PDF and MP3 up to 50 MB, video up to 100 MB. Visitors get exactly the file you add.</small>
        <List<Item> key={`l${group.id}`} items={group.items} onChange={(items) => edit({ items })} max={24} noun="Download" name={(f) => f.title} add={group.look === 'cards' ? 'Add a logo or photo' : 'Add a file'} make={() => ({ id: freshId(), title: '', about: '', file: null, preview: null, fit: 'cover' })}>
          {(f, part) => <FileItem item={f} cards={group.look === 'cards'} change={part} />}
        </List>
      </Card>
      <Card title="Line above the downloads"><Text label="Text" value={downloads.intro} max={160} onChange={(intro) => change({ intro })} hint="Shown on phones." /></Card>
    </>
  );
}

function Contact() {
  const [contact, change] = useSection('contact');
  const [kinds, setKinds] = useState(contact.kinds.join('\n'));
  return (
    <>
      <Card title="Your details" about="Anyone can see these on the site. Leave a field empty to keep it off.">
        <Text label="Contact name" value={contact.name} max={60} onChange={(name) => change({ name })} />
        <div className="two-up">
          <Text label="Phone number" type="tel" value={contact.phone} max={30} onChange={(phone) => change({ phone })} />
          <Text label="Email address" type="email" value={contact.email} max={100} onChange={(email) => change({ email })} />
        </div>
      </Card>
      <Card title="Gig request part">
        <Text label="Big heading" value={contact.heading} max={60} rows={4} onChange={(heading) => change({ heading })} hint="Each line here is a line on the site. Up to four short lines." />
        <Text label="Kinds of event" value={kinds} max={240} rows={5} onChange={(v) => { setKinds(v); change({ kinds: [...new Set(v.split('\n').map((k) => k.trim().slice(0, 28)).filter(Boolean))].slice(0, 8) }); }} hint="One per line. People pick one in the gig request form." />
      </Card>
    </>
  );
}

function Sharing() {
  const [general, change] = useSection('general');
  return (
    <>
      <Card title="When someone shares the link">
        <div className="share"><img src={general.share.url} alt="" /><div><b>{general.title}</b><span>{general.description}</span></div></div>
        <Photo label="Picture" button="Change picture" value={null} shape={1200 / 630} width={1200} format="jpeg" onChange={(share) => share && change({ share })} hint="WhatsApp and Facebook remember the old picture for a while." />
      </Card>
      <Card title="Words">
        <Text label="Site title" value={general.title} max={80} onChange={(title) => change({ title })} hint="The name in Google and in the browser tab." />
        <Text label="Description" value={general.description} max={200} rows={3} onChange={(description) => change({ description })} />
        <Text label="Small print" value={general.disclaimer} max={160} onChange={(disclaimer) => change({ disclaimer })} hint="At the very bottom of the site." />
      </Card>
    </>
  );
}

const editors: Record<string, () => React.ReactNode> = { home: Home, bio: Bio, 'line-up': LineUp, video: VideoPage, music: Music, reviews: Reviews, downloads: Downloads, contact: Contact, sharing: Sharing };
/** Starts fresh when the draft is dropped or replaced, so fields with their own text follow along. */
export default function Editor({ slug }: { slug: string }) {
  const { epoch } = useAdmin();
  const One = editors[slug];
  return <One key={epoch} />;
}
