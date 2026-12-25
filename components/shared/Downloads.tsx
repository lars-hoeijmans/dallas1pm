import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import type { Group, Item } from '@/lib/content';
import { usePreview } from '@/lib/ContentContext';
import { countDownload } from './Count';

/** Download link with the fill-and-tick feedback. */
function DownloadButton({ id, href, file, withIcon }: { id: string; href: string; file: string; withIcon?: boolean }) {
  const preview = usePreview();
  function feedback(e: React.MouseEvent<HTMLAnchorElement>) {
    const b = e.currentTarget;
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    if (!preview) countDownload(id);
    setTimeout(() => b.classList.add('done'), 640);
    setTimeout(() => b.classList.remove('done', 'busy'), 2600);
  }
  return (
    <a className="get" href={href} download={file} onClick={feedback}>
      <span className="g0" />
      <span className="g1">
        {withIcon && <svg width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M9 0v13M3 7.5l6 6 6-6M1 18.5h16" /></svg>}
        Download
      </span>
      <span className="g2">
        {withIcon && <svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="#fff" strokeWidth="3" aria-hidden="true"><path d="m1.5 8 6 6L18.5 1.5" /></svg>}
        Saved
      </span>
    </a>
  );
}

const fileLink = (id: string, f: NonNullable<Item['file']>) => ({ id, href: f.url, file: f.name });

/** The last part of a file name, for the tile of a file that has no picture. */
const extension = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? 'file').toUpperCase();

function Rows({ items }: { items: Item[] }) {
  return items.map((f) => (
    <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, minHeight: 86, borderBottom: '1px solid rgba(200,205,210,.2)' }}>
      <div style={{ minWidth: 0 }}>
        <span className="cond" style={{ fontSize: 24, lineHeight: 1.2, display: 'block', fontWeight: 700 }}>{f.title}</span>
        <span style={{ color: '#a5aab0', fontSize: 16 }}>{f.about}</span>
      </div>
      {f.file
        ? <div style={{ flex: '0 0 150px' }}><DownloadButton {...fileLink(f.id, f.file)} /></div>
        : <span className="cond" style={{ color: '#a5aab0', fontSize: 17, whiteSpace: 'nowrap' }}>Coming soon</span>}
    </div>
  ));
}

const fitted = (f: Item, pad: string): CSSProperties => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: f.fit, objectPosition: '50% 47%', padding: f.fit === 'contain' ? pad : 0, display: 'block' });

function Card({ item: f, big, wide }: { item: Item; big?: boolean; wide?: boolean }) {
  const [paper, setPaper] = useState(false);
  const logo = f.fit === 'contain';
  const pic: CSSProperties = { position: 'relative', overflow: 'hidden', background: big ? '#0c0c0e' : '#202226' };
  const size = big ? (wide ? 30 : 24) : wide ? 26 : 22;
  return (
    <div className="file" style={{ display: 'flex', flexDirection: 'column' }}>
      <div className="pic" style={wide ? { ...pic, flex: big ? 1 : undefined, ...(big ? { minHeight: 420 } : { height: 210 }) } : { ...pic, height: big ? 236 : 128 }}>
        {big && logo && <div style={paperStyle(paper)} />}
        {f.preview
          ? <Image src={f.preview.url} alt={f.title} width={f.preview.w} height={f.preview.h} sizes={wide ? (big ? '50vw' : '34vw') : big ? '90vw' : '45vw'} style={fitted(f, wide ? (big ? '48px 60px' : '30px 60px') : big ? '22px 24px' : '18px 14px')} />
          : <span className="cond" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: big ? 60 : 34, color: '#8a8f95' }}>{extension(f.file?.name ?? '')}</span>}
        {big && logo && <PaperToggle on={paper} toggle={() => setPaper(!paper)} />}
      </div>
      <div style={wide ? { display: 'grid', gridTemplateColumns: `1fr ${big ? 260 : 190}px`, alignItems: 'center' } : { display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ flex: 1, padding: big ? (wide ? '20px 26px' : '16px 18px') : wide ? '14px 24px' : '14px 14px 16px', minWidth: 0 }}>
          <span className="cond" style={{ fontSize: size, lineHeight: 1.25, display: 'block', fontWeight: 700 }}>{f.title}</span>
          {(big || !wide) && f.about && <span style={{ color: '#a5aab0', fontSize: wide ? 17 : 16 }}>{f.about}</span>}
        </div>
        {f.file ? <DownloadButton {...fileLink(f.id, f.file)} withIcon={big} /> : <span className="cond" style={{ padding: '16px 14px', color: '#a5aab0', fontSize: 17 }}>Coming soon</span>}
      </div>
    </div>
  );
}

/** One tab of the downloads: big picture cards, or a plain list of files. */
export function FileGroup({ group, wide }: { group: Group; wide?: boolean }) {
  if (group.look === 'list') return <Rows items={group.items} />;
  const [first, ...rest] = group.items;
  if (!wide) return (
    <div style={{ display: 'grid', gap: 14 }}>
      <Card item={first} big />
      {rest.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14 }}>{rest.map((f) => <Card key={f.id} item={f} />)}</div>}
    </div>
  );
  return (
    <>
      <div className={rest.length ? 'bento' : ''}>
        <Card item={first} big wide />
        {rest.length > 0 && <div style={{ display: 'grid', gap: 18, alignContent: 'start' }}>{rest.slice(0, 2).map((f) => <Card key={f.id} item={f} wide />)}</div>}
      </div>
      {rest.length > 2 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 18, marginTop: 18 }}>{rest.slice(2).map((f) => <Card key={f.id} item={f} wide />)}</div>}
    </>
  );
}

/** Light/dark backdrop toggle behind the full logo. */
function PaperToggle({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <button type="button" className="press" onClick={toggle} aria-label="Preview on light or dark" aria-pressed={on} style={{ position: 'absolute', right: 8, top: 8, width: 44, height: 44, display: 'grid', placeItems: 'center' }}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="#0a0a0b" stroke="#8a8f95" strokeWidth="2" /><path d="M13 2a11 11 0 0 1 0 22z" fill="#f1f2f3" /></svg>
    </button>
  );
}

const paperStyle = (on: boolean): CSSProperties => ({ position: 'absolute', inset: 0, background: '#f1f2f3', clipPath: `circle(${on ? 150 : 0}% at calc(100% - 30px) 30px)`, transition: 'clip-path .6s cubic-bezier(.22,.9,.24,1)' });
