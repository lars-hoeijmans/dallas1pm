'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { crestAlt, visible } from '@/lib/content';
import { useContent } from '@/lib/ContentContext';
import { STEP_TITLES, useBooking } from '@/lib/useBooking';
import { useShow } from '@/lib/useShow';
import { useStage } from '@/lib/useStage';
import { calm, clamp, css, landing } from '@/lib/util';
import { Paragraphs } from '../shared/Paragraphs';
import BookingSteps, { Ticks } from '../shared/BookingSteps';
import { FileGroup } from '../shared/Downloads';
import { ContactLines } from '../shared/ContactLines';
import { ArrowIcon, Cue, Embers, PlayIcon } from '../shared/Icons';
import Ground, { Rule } from '../shared/Ground';
import { MetalButton, Plate } from '../shared/Metal';
import Player from '../shared/Player';
import { ReviewDeck, useDeck } from '../shared/ReviewDeck';
import { Panes, Segmented } from '../shared/Tabs';
import { MiniPlayer, TrackList } from '../shared/Tracks';

const dockItems = [
  { id: 'bio', label: 'Band bio', icon: <svg width="22" height="22" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M14 9.5a4.8 4.8 0 0 1 9.6-.6L25 30H16z" /><path d="M42.5 30 45 11.4a4.5 4.5 0 0 1 9 1L51 32z" /><rect x="25.8" y="21" width="7.8" height="17" rx="3.9" /><rect x="34.8" y="22" width="7.6" height="16" rx="3.8" /><path d="M15 32h9v4.5a5.7 5.7 0 0 0 9.8 2.8 5.7 5.7 0 0 0 9.7-2.3V33h7.5v9.5c0 5-2.5 8-5 11V60H22v-6.5C17 49 15 45 15 39z" /></svg> },
  { id: 'av', label: 'Audio/Video', icon: <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeWidth="6" /><path fill="currentColor" d="M25 19.5 46 32 25 44.5z" /></svg> },
  { id: 'reviews', label: 'Reviews', icon: <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="m32 4 7.3 20.3 21.5.6-17 13.1 6.1 20.7L32 46.5 14.1 58.7l6.1-20.7-17-13.1 21.5-.6z" /></svg> },
  { id: 'downloads', label: 'Downloads', icon: <svg width="22" height="22" viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M25 5h14v21h11L32 45 14 26h11z" /><path d="M6 42h6v10h40V42h6v16H6z" /></svg> },
];

/** The hero burning away instead of dissolving in smoke, as it does on a computer. Off for now; true brings it back. */
const BURNS: boolean = false;

// Where the wordmark sits inside the crest artwork, in the artwork's own pixels.
const CREST_WIDTH = 1458;
const MARK_TOP = 77;
const MARK_HEIGHT = 599;
const BAR_LOGO_TOP = 3;
const BAR_LOGO_HEIGHT = 60;

export default function MobileSite({ active }: { active: boolean }) {
  const content = useContent();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [bioTab, setBio] = useState(0);
  const [dlTab, setDl] = useState(0);
  const [sheet, setSheet] = useState(false);
  const booking = useBooking();
  const { hero, bio, members, contact, general, downloads } = content;
  const { av, video, tracks, reviews, groups } = visible(content);
  const deck = useDeck(reviews);
  const dock = dockItems.filter((d) => d.id === 'av' ? av : d.id === 'reviews' ? reviews.length : d.id === 'downloads' ? groups.length : true);
  const layout = useRef({ height: 1, sections: [] as number[], current: -1 });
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
    const sc = scroller.current;
    if (!sc) return;
    if (theatre.current) return;
    const l = layout.current;
    const y = sc.scrollTop;
    const p = clamp(y / l.height);
    if (p < 1 && !calm()) {
      q('[data-hbg]').style.transform = `translate3d(0,${(p * 90).toFixed(1)}px,0)`;
      q('[data-band]').style.transform = `translate3d(0,${(p * 130).toFixed(1)}px,0) scale(${(1 + p * 0.16).toFixed(3)})`;
    }
    fly(y);
    // The hint goes at the first touch. The buttons follow the logo up and are gone before the menu brings its own.
    const cue = q('[data-cue]');
    const acts = q('.hacts');
    cue.style.opacity = clamp(1 - p * 9).toFixed(2);
    cue.style.visibility = p < 0.11 ? '' : 'hidden';
    acts.style.opacity = clamp(1.1 - p * 4).toFixed(2);
    acts.style.visibility = p < 0.27 ? '' : 'hidden';
    if (!calm()) acts.style.transform = `translate3d(0,${(p * -260).toFixed(1)}px,0)`;
    if (BURNS && !calm()) {
      // The first heading comes out of the fire red-hot and cools to white.
      const heat = 1 - clamp((p - 0.3) / 0.38);
      q('[data-hot]').style.opacity = heat.toFixed(2);
    }
    stage.burn(p);
    // The menu slides in once the hero, with its own buttons, is on its way out.
    root.current!.toggleAttribute('data-deep', p > 0.35);
    let k = 0;
    l.sections.forEach((t, i) => { if (y + l.height * 0.42 >= t) k = i; });
    if (k === l.current) return;
    l.current = k;
    const i = k - 1;
    const on = i >= 0 && i < root.current!.querySelectorAll('[data-go]').length;
    const lamp = q('[data-lamp]');
    lamp.style.opacity = on ? '1' : '0';
    if (on) lamp.style.transform = `translateX(${i * 100}%)`;
    root.current!.querySelectorAll('[data-go]').forEach((g, j) => {
      g.classList.toggle('on', j === i);
      if (j === i) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current');
    });
  };

  const measure = () => {
    const sc = scroller.current;
    if (!sc) return;
    layout.current = { height: sc.clientHeight, sections: sections().map((s) => s.offsetTop), current: -1 };
  };

  const stage = useStage({ active, root, scroller, measure, paint, playing: () => playing.current, inTheater: () => theatre.current, revealFrom: 0.45 });
  const getMetal = useCallback(() => stage.metal.current, [stage]);
  const show = useShow(root, getMetal);
  playing.current = show.v;
  theatre.current = show.theater;

  // The line-up rail: photos drift against the swipe and the ticks follow.
  const paintRail = () => {
    const rail = q('[data-rail]');
    if (!rail) return;
    const cards = Array.from(rail.children) as HTMLElement[];
    const f = rail.scrollLeft / Math.max(1, (cards[1]?.offsetLeft ?? 0) - cards[0].offsetLeft);
    const at = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 4 ? cards.length - 1 : Math.round(f);
    cards.forEach((c, i) => { c.querySelector('img')!.style.transform = `translate3d(${(clamp(i - f, -1, 1) * -7).toFixed(2)}%,0,0)`; c.classList.toggle('on', i === at); });
    q('[data-ticks]').childNodes.forEach((t, i) => (t as HTMLElement).classList.toggle('on', i <= at));
  };
  useEffect(() => { if (active) paintRail(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const jump = (id: string) => {
    const i = sections().findIndex((s) => s.dataset.sec === id);
    if (i >= 0) stage.travel(sections()[i].offsetTop + landing(id, false));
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
          <Ground />
          <div className="pin" data-sec="top"><div className="hero" data-hero>
            <div className="hbg dim" data-hbg />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="bandw" data-band style={css({ '--ar': (hero.photo.w / hero.photo.h).toFixed(3) })}><Image src={hero.photo.url} alt={hero.alt} width={hero.photo.w} height={hero.photo.h} sizes="104vw" loading="eager" /></div>
            <Embers count={11} start={6} step={37} spread={90} speed={[5, 6]} delay={1.7} drift={[29, 70]} />
            <div style={{ position: 'absolute', zIndex: 2, inset: 'auto 0 0', height: '42%', background: 'linear-gradient(transparent,rgba(7,7,8,.8) 52%,#070708)' }} />
            <canvas className="smk front" data-smk="front" aria-hidden="true" />
            <div className="hacts">
              <div data-in="1" style={{ display: 'grid', gridTemplateColumns: video ? '1fr auto' : '1fr', gap: 10 }}>
                <MetalButton variant="red" onClick={openSheet}>{hero.book}</MetalButton>
                {video && <MetalButton variant="dark" edge="#7d8288" style={{ width: 118 }} labelStyle={{ gap: 9 }} onClick={() => { jump('av'); show.play(true); }}><PlayIcon w={12} h={14} />{hero.watch}</MetalButton>}
              </div>
            </div>
            <Cue onClick={() => jump('bio')} />
            <canvas className="burn" data-burn={BURNS ? 'fire' : 'soft'} aria-hidden="true" />
          </div></div>

          <section data-sec="bio">
            <div style={{ position: 'relative' }}><h2>Band bio</h2>{BURNS && <span className="hot" data-hot aria-hidden="true">Band bio</span>}</div><Rule />
            <Segmented labels={bio.map((b) => b.tab)} value={bioTab} onChange={setBio} style={{ margin: '26px 0 20px' }} />
            <Panes value={bioTab} className="lead" style={{ minHeight: 150 }}>{bio.map((b) => ({ node: <Paragraphs text={b.text} /> }))}</Panes>
            {members.length > 0 && <><div className="rail" data-rail tabIndex={0} aria-label="Line-up" style={{ marginTop: 32 }} onScroll={() => requestAnimationFrame(() => { if (root.current) paintRail(); })}>
              {members.map((m) => (
                <div className="mem" key={m.id}>
                  <Image src={m.photo.url} alt={m.alt || m.name} width={460} height={575} sizes="(max-width: 480px) 90vw, 430px" />
                  <div><span className="nm">{m.name}</span><span className="rd">{m.role}</span></div>
                </div>
              ))}
            </div>
            <div data-ticks aria-hidden="true" style={{ display: 'flex', gap: 6, marginTop: 18 }}>{members.map((m) => <span key={m.id} className="tick" />)}</div></>}
          </section>

          {av && <section data-sec="av">
            <h2 data-rise style={{ whiteSpace: 'nowrap' }}>Audio / Video</h2><Rule />
            {video && <div className="pwrap" data-rise style={{ marginTop: 28 }}><Player show={show} /></div>}
            {tracks.length > 0 && <div style={{ marginTop: 36 }}><TrackList show={show} titleSize={18} /></div>}
          </section>}

          {reviews.length > 0 && <section data-sec="reviews">
            <h2 data-rise>Reviews</h2><Rule />
            <ReviewDeck deck={deck} style={{ marginTop: 28 }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="cond" style={{ fontSize: 17, color: '#a5aab0' }}>{deck.position} of {reviews.length}</span>
              {reviews.length > 1 && <MetalButton variant="dark" edge="#7d8288" style={{ width: 118, height: 44 }} onClick={deck.next}>Next <ArrowIcon /></MetalButton>}
            </div>
          </section>}

          {groups.length > 0 && <section data-sec="downloads">
            <h2 data-rise>Downloads</h2><Rule />
            <p data-rise className="lead" style={{ margin: '24px 0 0' }}>{downloads.intro}</p>
            <Segmented labels={groups.map((g) => g.name)} value={dlTab} onChange={setDl} style={{ margin: '28px 0 20px' }} />
            <Panes value={dlTab} className="snug">{groups.map((g) => ({ node: <FileGroup group={g} /> }))}</Panes>
          </section>}

          <section data-sec="booking" style={{ marginTop: 40, padding: '96px 20px 140px', isolation: 'isolate', overflow: 'hidden' }}>
            <div className="hbg" style={{ zIndex: -1, inset: 0, backgroundPosition: '88% 100%' }} />
            <div style={{ position: 'absolute', zIndex: -1, inset: 0, background: 'linear-gradient(180deg,rgba(7,7,8,.7),rgba(7,7,8,.5) 45%,rgba(7,7,8,.62) 78%,rgba(7,7,8,.9))' }} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <h2 data-rise>{contact.heading}</h2>
            <MetalButton variant="red" data-rise="" onClick={openSheet} style={{ width: '100%', margin: '24px 0' }}>{hero.book}</MetalButton>
            <div data-rise className="cond" style={{ fontSize: 18, lineHeight: 1.55 }}><ContactLines contact={contact} /></div>
            <p style={{ margin: '60px 0 0', fontSize: 15, color: '#a5aab0' }}>{general.disclaimer}</p>
          </section>
        </main>
      </div>

      <canvas className="smk wipe" data-smk="wipe" aria-hidden="true" />
      <div className="top" data-top>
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

      <nav className={`dock ${sheet || show.theater ? 'off' : ''}`} style={css({ '--n': dock.length })} aria-label="Main">
        <span className="edge" style={{ background: 'linear-gradient(180deg,#6f757b,#3a3d41)' }} />
        <span className="fill" style={{ background: 'linear-gradient(180deg,#1d1e21,#0d0d0f)' }} />
        <Plate kind={0} />
        <div className="lamp" data-lamp />
        <div className="in">
          {dock.map((d) => <button key={d.id} type="button" className="di" data-go={d.id} onClick={() => jump(d.id)}>{d.icon}{d.label}</button>)}
          <MetalButton variant="red" style={{ height: 42, fontSize: 16, padding: '0 10px' }} onClick={openSheet}>Request</MetalButton>
        </div>
      </nav>

      <div className={`veil ${sheet ? 'on' : ''}`} onClick={closeSheet} />
      <div ref={sheetEl} className={`sheet ${sheet ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label="Request a gig">
        <span className="edge chrome" /><span className="fill" style={{ background: '#131416' }} />
        <div style={{ position: 'absolute', inset: '0 0 auto', height: 104, padding: '12px 20px 0', touchAction: 'none', cursor: 'grab' }} onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
          <div style={{ width: 44, height: 4, background: '#7d8288', margin: '0 auto 16px' }} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
            <span style={{ font: '700 29px/1 var(--font-title), serif', letterSpacing: '-.015em' }}>{STEP_TITLES[booking.step]}</span>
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
