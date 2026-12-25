'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { bandAlt, bio, contact, crestAlt, disclaimer, downloads, downloadTabs, members, musicFiles, techFiles } from '@/lib/content';
import { STEP_TITLES, useBooking } from '@/lib/useBooking';
import { useShow } from '@/lib/useShow';
import { useStage } from '@/lib/useStage';
import { calm, clamp, css } from '@/lib/util';
import BookingSteps, { Ticks } from '../shared/BookingSteps';
import { DownloadButton, PaperToggle, PendingFiles, paperStyle } from '../shared/Downloads';
import { ArrowIcon, Embers, PlayIcon } from '../shared/Icons';
import { MetalButton, Plate } from '../shared/Metal';
import Player from '../shared/Player';
import { ReviewDeck, useDeck } from '../shared/ReviewDeck';
import { Panes, Segmented } from '../shared/Tabs';
import { MiniPlayer, TrackList } from '../shared/Tracks';

const dockItems = [
  { id: 'bio', label: 'Band bio', icon: <svg width="26" height="26" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M14 9.5a4.8 4.8 0 0 1 9.6-.6L25 30H16z" /><path d="M42.5 30 45 11.4a4.5 4.5 0 0 1 9 1L51 32z" /><rect x="25.8" y="21" width="7.8" height="17" rx="3.9" /><rect x="34.8" y="22" width="7.6" height="16" rx="3.8" /><path d="M15 32h9v4.5a5.7 5.7 0 0 0 9.8 2.8 5.7 5.7 0 0 0 9.7-2.3V33h7.5v9.5c0 5-2.5 8-5 11V60H22v-6.5C17 49 15 45 15 39z" /></svg> },
  { id: 'av', label: 'Audio/Video', icon: <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeWidth="6" /><path fill="currentColor" d="M25 19.5 46 32 25 44.5z" /></svg> },
  { id: 'reviews', label: 'Reviews', icon: <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="m32 4 7.3 20.3 21.5.6-17 13.1 6.1 20.7L32 46.5 14.1 58.7l6.1-20.7-17-13.1 21.5-.6z" /></svg> },
  { id: 'downloads', label: 'Downloads', icon: <svg width="26" height="26" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M25 5h14v21h11L32 45 14 26h11z" /><path d="M6 42h6v10h40V42h6v16H6z" /></svg> },
];

// Where the wordmark sits inside the crest artwork, in the artwork's own pixels.
const CREST_WIDTH = 1458;
const MARK_TOP = 77;
const MARK_HEIGHT = 599;
const BAR_LOGO_TOP = 3;
const BAR_LOGO_HEIGHT = 76;

export default function MobileSite({ active }: { active: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [bioTab, setBio] = useState(0);
  const [dlTab, setDl] = useState(0);
  const [paper, setPaper] = useState(false);
  const [sheet, setSheet] = useState(false);
  const booking = useBooking();
  const deck = useDeck();
  const layout = useRef({ height: 1, max: 1, sections: [] as number[], current: -1 });
  const playing = useRef(false);
  const theatre = useRef(false);

  const q = <T extends Element = HTMLElement>(s: string) => root.current!.querySelector<T & HTMLElement>(s)!;
  const sections = () => Array.from(root.current!.querySelectorAll<HTMLElement>('[data-sec]'));

  // Scroll drives the logo: full crest in the hero, just the wordmark in the top bar.
  const fly = (y: number) => {
    const logo = q('[data-flyer]');
    const t = clamp(y / (layout.current.height * 0.5));
    const e = calm() ? Math.round(t) : t * t * (3 - 2 * t);
    const k = logo.offsetWidth / CREST_WIDTH;
    const scale = BAR_LOGO_HEIGHT / (MARK_HEIGHT * k);
    const x = (root.current!.offsetWidth - CREST_WIDTH * k * scale) / 2 - logo.offsetLeft;
    const dy = BAR_LOGO_TOP - logo.offsetTop - MARK_TOP * k * scale;
    logo.style.transform = `translate3d(${(x * e).toFixed(2)}px,${(dy * e).toFixed(2)}px,0) scale(${(1 + (scale - 1) * e).toFixed(4)})`;
    // The knight, flag and banner melt away, leaving the wordmark that was inside them all along.
    const melt = clamp((e - 0.25) / 0.6);
    q('[data-full]').style.opacity = (1 - melt).toFixed(3);
    q('[data-mark]').style.opacity = melt.toFixed(3);
    const bar = clamp((e - 0.3) / 0.7);
    q('[data-top]').style.transform = `translateY(${((1 - bar) * -101).toFixed(1)}%)`;
  };

  const paint = () => {
    const sc = scroller.current!;
    if (theatre.current) return;
    const l = layout.current;
    const y = sc.scrollTop;
    const p = clamp(y / l.height);
    if (p < 1 && !calm()) {
      q('[data-hbg]').style.transform = `translate3d(0,${(p * 90).toFixed(1)}px,0)`;
      q('[data-band]').style.transform = `translate3d(0,${(p * 130).toFixed(1)}px,0) scale(${(1 + p * 0.16).toFixed(3)})`;
    }
    fly(y);
    if (!calm()) {
      // The first heading comes out of the fire red-hot and cools to white.
      const heat = 1 - clamp((p - 0.3) / 0.38);
      const h = q('[data-hot]');
      h.style.color = heat ? `color-mix(in srgb, #ff7a3c ${(heat * 100).toFixed(0)}%, #f1f2f3)` : '';
      h.style.textShadow = heat ? `0 0 ${(heat * 26).toFixed(0)}px rgba(255,60,24,${(heat * 0.85).toFixed(2)})` : '';
    }
    stage.burn(p);
    stage.rest(p >= 1);
    q('[data-prog]').style.transform = `scaleX(${Math.min(1, y / l.max).toFixed(4)})`;
    let k = 0;
    l.sections.forEach((t, i) => { if (y + l.height * 0.42 >= t) k = i; });
    if (k === l.current) return;
    l.current = k;
    const i = k - 1;
    const on = i >= 0 && i < 4;
    const lamp = q('[data-lamp]');
    lamp.style.opacity = on ? '1' : '0';
    if (on) lamp.style.transform = `translateX(${i * 100}%)`;
    root.current!.querySelectorAll('[data-go]').forEach((g, j) => {
      g.classList.toggle('on', j === i);
      if (j === i) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current');
    });
  };

  const measure = () => {
    const sc = scroller.current!;
    layout.current = { height: sc.clientHeight, max: Math.max(1, sc.scrollHeight - sc.clientHeight), sections: sections().map((s) => s.offsetTop), current: -1 };
  };

  const stage = useStage({ active, root, scroller, measure, paint, playing: () => playing.current, inTheater: () => theatre.current, revealFrom: 0.45 });
  const getMetal = useCallback(() => stage.metal.current, [stage]);
  const show = useShow(root, getMetal);
  playing.current = show.v;
  theatre.current = show.theater;

  // The line-up rail: photos drift against the swipe and the ticks follow.
  const paintRail = () => {
    const rail = q('[data-rail]');
    const cards = Array.from(rail.children) as HTMLElement[];
    const f = rail.scrollLeft / Math.max(1, cards[1].offsetLeft - cards[0].offsetLeft);
    const at = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 4 ? cards.length - 1 : Math.round(f);
    cards.forEach((c, i) => { (c.firstElementChild as HTMLElement).style.transform = `translate3d(${(clamp(i - f, -1, 1) * -7).toFixed(2)}%,0,0)`; });
    q('[data-ticks]').childNodes.forEach((t, i) => (t as HTMLElement).classList.toggle('on', i <= at));
  };
  useEffect(() => { if (active) paintRail(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = (id: string) => {
    const i = sections().findIndex((s) => s.dataset.sec === id);
    if (i >= 0) stage.travel(sections()[i].offsetTop + (i ? 24 : 0));
  };
  const openSheet = () => { if (booking.step === 3) booking.reset(); setSheet(true); };
  const closeSheet = () => setSheet(false);

  // Drag the sheet's header down to close it.
  const drag = useRef<{ y: number; t: number; d: number } | null>(null);
  const sheetEl = useRef<HTMLDivElement>(null);
  const dragStart = (e: React.PointerEvent) => {
    drag.current = { y: e.clientY, t: performance.now(), d: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    sheetEl.current!.style.transition = 'none';
  };
  const dragMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const d = e.clientY - drag.current.y;
    drag.current.d = d;
    sheetEl.current!.style.transform = `translateY(${d > 0 ? d : d * 0.12}px)`;
  };
  const dragEnd = () => {
    const h = drag.current;
    const el = sheetEl.current!;
    if (!h) return;
    drag.current = null;
    el.style.transition = '';
    void el.offsetHeight;
    el.style.transform = '';
    if (h.d > 130 || (h.d > 20 && h.d / (performance.now() - h.t) > 0.5)) closeSheet();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (show.theater) show.theaterOn(false);
    else if (sheet) closeSheet();
  };

  return (
    <div className="m" ref={root} onKeyDown={onKey}>
      <div className={`scroll ${sheet ? 'back' : ''}`} ref={scroller}>
        <main>
          <div className="pin" data-sec="top"><div className="hero" data-hero>
            <div className="hbg" data-hbg />
            <div className="beam" style={css({ left: '4%', background: 'linear-gradient(180deg,rgba(255,70,76,.85),transparent 92%)', '--a': '-16deg', '--b': '7deg' })} />
            <div className="beam" style={css({ right: '2%', background: 'linear-gradient(180deg,rgba(255,50,58,.8),transparent 92%)', '--a': '18deg', '--b': '-5deg', animationDuration: '9s' })} />
            <div className="beam" style={css({ left: '38%', background: 'linear-gradient(180deg,rgba(220,230,255,.45),transparent 90%)', '--a': '9deg', '--b': '-11deg', animationDuration: '11s' })} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="bandw" data-band><Image src="/images/band.webp" alt={bandAlt} width={1776} height={1003} sizes="140vw" loading="eager" /></div>
            <Embers count={11} start={6} step={37} spread={90} speed={[5, 6]} delay={1.7} drift={[29, 70]} />
            <div style={{ position: 'absolute', zIndex: 2, inset: 'auto 0 0', height: '42%', background: 'linear-gradient(transparent,rgba(7,7,8,.8) 52%,#070708)' }} />
            <canvas className="smk front" data-smk="front" aria-hidden="true" />
            <div className="hfoot">
              <div data-in="1" style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
                <MetalButton variant="red" onClick={openSheet}>Booking &amp; contact</MetalButton>
                <MetalButton variant="dark" edge="#7d8288" style={{ width: 118 }} labelStyle={{ gap: 9 }} onClick={() => { jump('av'); show.play(true); }}><PlayIcon w={12} h={14} />Watch</MetalButton>
              </div>
            </div>
            <canvas className="burn" data-burn="fire" aria-hidden="true" />
          </div></div>

          <section data-sec="bio">
            <h2 data-hot>Band bio</h2>
            <Segmented labels={bio.map((b) => b.tab)} value={bioTab} onChange={setBio} style={{ margin: '34px 0 24px' }} />
            <Panes value={bioTab} style={{ fontSize: 21, lineHeight: 1.45, color: '#d9dcdf', minHeight: 150 }}>{bio.map((b) => ({ node: b.text }))}</Panes>
            <div className="rail" data-rail tabIndex={0} aria-label="Line-up" style={{ marginTop: 32 }} onScroll={() => requestAnimationFrame(() => { if (root.current) paintRail(); })}>
              {members.map((m) => (
                <div className="mem" key={m.img}>
                  <Image src={m.img} alt={m.alt} width={460} height={575} sizes="(max-width: 480px) 90vw, 430px" />
                  <div><span className="cond" style={{ display: 'block', fontSize: 34, lineHeight: 1, fontWeight: 700 }}>{m.name}</span><span style={{ color: '#c9cdd1' }}>{m.role}</span></div>
                </div>
              ))}
            </div>
            <div data-ticks aria-hidden="true" style={{ display: 'flex', gap: 6, marginTop: 18 }}>{members.map((m) => <span key={m.img} className="tick" />)}</div>
          </section>

          <section data-sec="av">
            <h2 data-rise>Audio<br />/ Video</h2>
            <div className="pwrap" data-rise style={{ marginTop: 34 }}><Player show={show} /></div>
            <div style={{ marginTop: 36 }}><TrackList show={show} titleSize={23} /></div>
          </section>

          <section data-sec="reviews">
            <h2 data-rise>Reviews</h2>
            <ReviewDeck deck={deck} style={{ marginTop: 38 }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="cond" style={{ fontSize: 20, color: '#c9cdd1' }}>{deck.position} of 3</span>
              <MetalButton variant="dark" edge="#7d8288" style={{ width: 150, height: 50 }} onClick={deck.next}>Next <ArrowIcon /></MetalButton>
            </div>
          </section>

          <section data-sec="downloads">
            <h2 data-rise style={{ fontSize: 70 }}>Downloads</h2>
            <p data-rise style={{ margin: '22px 0 0', fontSize: 19, lineHeight: 1.45, color: '#c9cdd1' }}>Everything you need to announce and stage the show.</p>
            <Segmented labels={downloadTabs} value={dlTab} onChange={setDl} style={{ margin: '28px 0 20px' }} />
            <Panes value={dlTab}>{[
              { node: (
                <div style={{ display: 'grid', gap: 14 }}>
                  <div className="file">
                    <div style={{ height: 236, position: 'relative', overflow: 'hidden', background: '#0c0c0e' }}>
                      <div style={paperStyle(paper)} />
                      <Image src="/images/crest.webp" alt="Full logo" width={1458} height={902} sizes="90vw" style={{ position: 'absolute', inset: '22px 24px', width: 'calc(100% - 48px)', height: 'calc(100% - 44px)', objectFit: 'contain' }} />
                      <PaperToggle on={paper} toggle={() => setPaper(!paper)} />
                    </div>
                    <div style={{ padding: '16px 18px' }}><span className="cond" style={{ fontSize: 24, display: 'block', fontWeight: 700 }}>Full logo</span><span style={{ color: '#a5aab0', fontSize: 16 }}>PNG, transparent, 1458 × 902</span></div>
                    <DownloadButton {...downloads.logo} withIcon />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 14 }}>
                    <div className="file">
                      <div style={{ height: 128, padding: '18px 14px', background: '#202226' }}><Image src="/images/wordmark.webp" alt="Wordmark" width={1458} height={599} sizes="45vw" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} /></div>
                      <div style={{ padding: '14px 14px 16px' }}><span className="cond" style={{ fontSize: 22, display: 'block', fontWeight: 700 }}>Wordmark</span><span style={{ color: '#a5aab0', fontSize: 16 }}>PNG</span></div>
                      <DownloadButton {...downloads.wordmark} />
                    </div>
                    <div className="file">
                      <Image src="/images/press.jpg" alt="Press photo of the band" width={1776} height={1003} sizes="45vw" style={{ width: '100%', height: 128, objectFit: 'cover', objectPosition: '55% 40%', display: 'block' }} />
                      <div style={{ padding: '14px 14px 16px' }}><span className="cond" style={{ fontSize: 22, display: 'block', fontWeight: 700 }}>Press photo</span><span style={{ color: '#a5aab0', fontSize: 16 }}>JPG</span></div>
                      <DownloadButton {...downloads.photo} />
                    </div>
                  </div>
                </div>
              ) },
              { node: <PendingFiles files={musicFiles} /> },
              { node: <PendingFiles files={techFiles} /> },
            ]}</Panes>
          </section>

          <section data-sec="booking" style={{ marginTop: 104, padding: '130px 20px 170px', isolation: 'isolate', overflow: 'hidden' }}>
            <div className="hbg" style={{ zIndex: -1, inset: 0, backgroundPosition: '88% 100%' }} />
            <div style={{ position: 'absolute', zIndex: -1, inset: 0, background: 'linear-gradient(180deg,#070708,rgba(7,7,8,.1) 45%,rgba(7,7,8,.35) 78%,rgba(7,7,8,.85))' }} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <h2 data-rise>Bring<br />the band<br />to your<br />stage</h2>
            <MetalButton variant="red" data-rise="" onClick={openSheet} style={{ width: '100%', height: 64, margin: '38px 0 34px', fontSize: 23 }}>Booking &amp; contact</MetalButton>
            <div data-rise className="cond" style={{ fontSize: 26, lineHeight: 1.45 }}>{contact.map((c) => <div key={c}>{c}</div>)}</div>
            <p style={{ margin: '60px 0 0', fontSize: 16, color: '#c9cdd1' }}>{disclaimer}</p>
          </section>
        </main>
      </div>

      <canvas className="smk wipe" data-smk="wipe" aria-hidden="true" />
      <div className="top" data-top>
        <div className="prog" data-prog />
        <div className="tplate"><span className="edge chrome" /><span className="fill" style={{ background: '#0d0d0f' }} /></div>
        <div className="tbar"><span className="edge chrome" /><span className="fill" style={{ background: 'linear-gradient(180deg,#1b1c1f,#0c0c0e)' }} /><Plate kind={0} /></div>
      </div>

      {/* The hero logo. It sits outside the scroller so it can fly into the top bar. */}
      <h1 className="flyer" data-flyer>
        <span className="flyer-full" data-full>
          <Image data-in="0" src="/images/crest.webp" alt={crestAlt} width={1458} height={902} sizes="90vw" loading="eager" />
          <span className="sweep" aria-hidden="true" />
        </span>
        <Image className="flyer-mark" data-mark src="/images/wordmark.webp" alt="" width={1458} height={599} sizes="90vw" loading="eager" />
      </h1>

      <MiniPlayer show={show} hidden={sheet} />

      <nav className={`dock ${sheet || show.theater ? 'off' : ''}`} aria-label="Main">
        <span className="edge" style={{ background: 'linear-gradient(180deg,#a9aeb3,#45494e 40%,#2b2d31)' }} />
        <span className="fill" style={{ background: 'linear-gradient(180deg,#1d1e21,#0d0d0f)' }} />
        <Plate kind={0} />
        <div className="lamp" data-lamp />
        <div className="in">
          {dockItems.map((d) => <button key={d.id} type="button" className="di" data-go={d.id} onClick={() => jump(d.id)}>{d.icon}{d.label}</button>)}
          <MetalButton variant="red" style={{ height: 50, fontSize: 20 }} onClick={openSheet}>Book</MetalButton>
        </div>
      </nav>

      <div className={`veil ${sheet ? 'on' : ''}`} onClick={closeSheet} />
      <div ref={sheetEl} className={`sheet ${sheet ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label="Booking and contact">
        <span className="edge chrome" /><span className="fill" style={{ background: '#131416' }} />
        <div style={{ position: 'absolute', inset: '0 0 auto', height: 104, padding: '12px 20px 0', touchAction: 'none', cursor: 'grab' }} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
          <div style={{ width: 44, height: 4, background: '#7d8288', margin: '0 auto 16px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
            <span style={{ font: '700 40px/1 var(--font-display), serif' }}>{STEP_TITLES[booking.step]}</span>
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={closeSheet} aria-label="Close" style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', marginRight: -10 }}>
              <svg width="18" height="18" viewBox="0 0 18 18" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="m1 1 16 16M17 1 1 17" /></svg>
            </button>
          </div>
          <Ticks step={booking.step} gap={6} top={12} />
        </div>
        <BookingSteps booking={booking} doneLabel="Back to the site" onDone={() => { closeSheet(); booking.reset(); }} />
      </div>
    </div>
  );
}
