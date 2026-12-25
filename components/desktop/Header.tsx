import Image from 'next/image';
import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { MetalButton, Plate } from '../shared/Metal';

export type HeaderHandle = {
  /** Move the red line under the section in view. */
  setCurrent: (i: number) => void;
  close: () => void;
};

type Props = {
  ref: Ref<HeaderHandle>;
  bio: string[];
  groups: string[];
  has: { video: boolean; tracks: boolean; reviews: boolean };
  onSection: (id: string) => void;
  onBio: (i: number) => void;
  onDownloads: (i: number) => void;
  onVideo: () => void;
  onAudio: () => void;
  onWatch: () => void;
};

const allItems = [
  { id: 'bio', label: 'Band bio', panel: 0 },
  { id: 'av', label: 'Audio / Video', panel: 1 },
  { id: 'reviews', label: 'Reviews', panel: null },
  { id: 'downloads', label: 'Downloads', panel: 2 },
];
const PANELS = [{ w: 372, h: 156 }, { w: 320, h: 112 }, { w: 372, h: 156 }];
const cut = 'polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)';

/** Desktop top bar with the logo plate, navigation and drop-down panels. */
export default function Header({ ref, bio, groups, has, onSection, onBio, onDownloads, onVideo, onAudio, onWatch }: Props) {
  const items = allItems.filter((i) => i.id === 'av' ? has.video || has.tracks : i.id === 'reviews' ? has.reviews : i.id === 'downloads' ? groups.length : true);
  const [open, setOpen] = useState<number | null>(null);
  const [was, setWas] = useState(0);
  const [x, setX] = useState(0);
  const nav = useRef<HTMLElement>(null);
  const current = useRef(-1);
  const timer = useRef(0);
  // Ignore hovers for a moment after a click, while the page travels under the pointer.
  const quiet = useRef(0);

  const light = () => {
    const lamp = nav.current!.querySelector<HTMLElement>('.lamp')!;
    const g = nav.current!.querySelectorAll<HTMLElement>('.ni')[current.current];
    if (!g) { lamp.style.opacity = '0'; return; }
    lamp.style.opacity = '1';
    lamp.style.width = `${g.offsetWidth}px`;
    lamp.style.transform = `translateX(${g.offsetLeft}px)`;
  };
  const shut = () => setOpen((o) => { if (o !== null) setWas(o); return null; });
  const close = () => { quiet.current = performance.now() + 1100; clearTimeout(timer.current); shut(); };

  useImperativeHandle(ref, () => ({
    setCurrent(i) {
      current.current = i;
      nav.current?.querySelectorAll('.ni').forEach((g, j) => {
        g.classList.toggle('on', j === i);
        if (j === i) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current');
      });
      if (nav.current) light();
    },
    close,
  }));

  const enter = (panel: number | null) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || performance.now() < quiet.current) return;
    clearTimeout(timer.current);
    if (panel === null) { shut(); return; }
    setX(Math.max(0, e.currentTarget.offsetLeft - 8));
    if (open === null) setWas(panel);
    setOpen(panel);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(shut, 130);
  };
  const run = (f: () => void) => () => { close(); f(); };

  // Three entries fit; a fourth makes the panel taller.
  const extra = (n: number) => Math.max(0, n - 3) * 44;
  const base = PANELS[open ?? was];
  const size = { w: base.w, h: base.h + extra([bio.length, 0, groups.length][open ?? was]) };
  const panel = (i: number) => `mp ${open === i ? 'on' : ''}`;

  return (
    <header className="hdr" data-hdr onPointerLeave={leave}>
      <div className="plate" aria-hidden="true"><span className="edge chrome" /><span className="fill" style={{ background: '#0d0d0f' }} /><Plate kind={0} /></div>
      <div className="barb" aria-hidden="true"><span className="edge" style={{ background: 'linear-gradient(180deg,#7d8389,#44484d)' }} /><span className="fill" style={{ background: 'linear-gradient(180deg,#1b1c1f,#0c0c0e)' }} /><Plate kind={0} /></div>
      <button type="button" className="logo" onClick={run(() => onSection('top'))} aria-label="Dallas 1pm, to the top"><Image src="/images/wordmark.webp" alt="" width={1458} height={599} sizes="320px" loading="eager" /></button>
      <nav ref={nav} className="items" aria-label="Main">
        <div className="lamp" />
        {items.map((item, i) => (
          <button key={item.id} type="button" className="ni" aria-expanded={item.panel === null ? undefined : open === item.panel} onPointerEnter={enter(item.panel)} onClick={run(() => onSection(item.id))}>
            {item.label}
            {item.panel !== null && <> <svg width="9" height="6" viewBox="0 0 13 9" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5 11.5 1.5" /></svg></>}
          </button>
        ))}
      </nav>
      <MetalButton variant="red" shape="hbook" edge="#d8434b" onPointerEnter={() => { clearTimeout(timer.current); shut(); }} onClick={run(() => onSection('booking'))}>Request a gig</MetalButton>
      <div className={`mega ${open !== null ? 'on' : ''}`} style={{ width: size.w, height: size.h, transform: `translateX(${x}px)${open === null ? ' translateY(-4px)' : ''}` }}>
        <span className="edge" style={{ background: '#3f4347' }} /><span className="fill" style={{ background: '#131417' }} />
        <div className={panel(0)}>
          <div className="ml">{bio.map((t, i) => <button key={i} type="button" onClick={run(() => onBio(i))}>{t}</button>)}</div>
          <Image src="/images/press-live.jpg" alt="" width={1254} height={1254} sizes="360px" style={{ width: 180, height: '100%', objectFit: 'cover', objectPosition: '62% 60%', clipPath: cut }} />
        </div>
        <div className={panel(1)}>
          <div className="ml">{has.video && <button type="button" onClick={run(onVideo)}>Video</button>}{has.tracks && <button type="button" onClick={run(onAudio)}>Audio</button>}</div>
          {has.video && <button type="button" onClick={run(onWatch)} aria-label="Play live video" className="press" style={{ position: 'relative', width: 164, height: '100%', overflow: 'hidden', clipPath: cut }}>
            <Image src="/images/press-live.jpg" alt="" width={1254} height={1254} sizes="420px" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 60%', display: 'block', filter: 'brightness(.6)' }} />
            <svg width="20" height="22" viewBox="0 0 34 38" style={{ position: 'absolute', left: 73, top: 'calc(50% - 11px)' }} aria-hidden="true"><path fill="#fff" d="M1 1 33 19 1 37z" /></svg>
          </button>}
        </div>
        <div className={panel(2)}>
          <div className="ml">{groups.map((t, i) => <button key={i} type="button" onClick={run(() => onDownloads(i))}>{t}</button>)}</div>
          <div style={{ width: 180, display: 'grid', placeItems: 'center', background: '#0c0c0e', clipPath: cut }}><Image src="/images/crest.webp" alt="" width={1458} height={902} sizes="150px" style={{ width: 144 }} /></div>
        </div>
      </div>
    </header>
  );
}
