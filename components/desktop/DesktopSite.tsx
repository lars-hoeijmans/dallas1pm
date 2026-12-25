'use client';

import Image from 'next/image';
import { useCallback, useRef, useState } from 'react';
import { bandAlt, bio, contact, crestAlt, disclaimer, downloads, downloadTabs, members, musicFiles, techFiles } from '@/lib/content';
import { STEP_TITLES, useBooking } from '@/lib/useBooking';
import { useShow } from '@/lib/useShow';
import { useStage } from '@/lib/useStage';
import { calm, clamp, css } from '@/lib/util';
import BookingSteps, { Ticks } from '../shared/BookingSteps';
import { DownloadButton, PaperToggle, PendingFiles, paperStyle } from '../shared/Downloads';
import { ArrowIcon, Embers, PlayIcon } from '../shared/Icons';
import Ground, { Rule } from '../shared/Ground';
import { MetalButton } from '../shared/Metal';
import Player from '../shared/Player';
import { ReviewDeck, useDeck } from '../shared/ReviewDeck';
import { Panes, Segmented } from '../shared/Tabs';
import { MiniPlayer, TrackList } from '../shared/Tracks';
import Header, { type HeaderHandle } from './Header';

/** A heading word that rises out of its own line. */
const Word = ({ children }: { children: string }) => <span className="ln"><span>{children}</span></span>;

export default function DesktopSite({ active }: { active: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HeaderHandle>(null);
  const [bioTab, setBio] = useState(0);
  const [dlTab, setDl] = useState(0);
  const [paper, setPaper] = useState(false);
  const [member, setMember] = useState(0);
  const booking = useBooking();
  const deck = useDeck();
  const layout = useRef({ width: 1, height: 1, max: 1, sections: [] as number[], playerTop: 0, current: -1, tilt: -1 });
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0, frame: 0 });
  const playing = useRef(false);
  const theatre = useRef(false);

  const q = (s: string) => root.current!.querySelector<HTMLElement>(s)!;
  const sections = () => Array.from(root.current!.querySelectorAll<HTMLElement>('[data-sec]'));

  const paint = () => {
    if (theatre.current) return;
    const l = layout.current;
    const y = scroller.current!.scrollTop;
    const p = clamp(y / l.height);
    if (!calm()) {
      if (p < 1) {
        q('[data-hbg]').style.transform = `translate3d(0,${(p * 140).toFixed(1)}px,0)`;
        q('[data-band]').style.transform = `translate3d(0,${(p * 90).toFixed(1)}px,0) scale(${(1 + p * 0.1).toFixed(4)})`;
        const crest = q('[data-crest]');
        crest.style.transform = `translate3d(0,${(p * -110).toFixed(1)}px,0)`;
        crest.style.opacity = Math.max(0, 1 - p * 1.5).toFixed(3);
      }
      // The player tips up into place as it arrives.
      const k = clamp((y + l.height - l.playerTop) / (l.height * 0.8));
      const k2 = 1 - (1 - k) ** 2;
      if (k !== l.tilt) {
        l.tilt = k;
        q('.pwrap').style.transform = k === 1 ? 'none' : `perspective(1600px) rotateX(${((1 - k2) * 16).toFixed(2)}deg) scale(${(0.8 + 0.2 * k2).toFixed(4)})`;
      }
    }
    q('[data-hdr]').classList.toggle('tight', y > 60);
    stage.burn(p);
    stage.rest(p >= 1);
    q('[data-prog]').style.transform = `scaleX(${Math.min(1, y / l.max).toFixed(4)})`;
    let k = 0;
    l.sections.forEach((t, i) => { if (y + l.height * 0.45 >= t) k = i; });
    if (k !== l.current) { l.current = k; header.current?.setCurrent(k - 1); }
  };

  const measure = () => {
    const sc = scroller.current!;
    let playerTop = 0;
    for (let e: HTMLElement | null = q('.pwrap'); e && e !== sc; e = e.offsetParent as HTMLElement | null) playerTop += e.offsetTop;
    layout.current = { width: sc.clientWidth, height: sc.clientHeight, max: Math.max(1, sc.scrollHeight - sc.clientHeight), sections: sections().map((s) => s.offsetTop), playerTop, current: -1, tilt: -1 };
  };

  const stage = useStage({ active, root, scroller, measure, paint, playing: () => playing.current, inTheater: () => theatre.current, revealFrom: 0.4 });
  const getMetal = useCallback(() => stage.metal.current, [stage]);
  const show = useShow(root, getMetal);
  playing.current = show.v;
  theatre.current = show.theater;

  const jump = (id: string) => {
    header.current?.close();
    if (id === 'booking' && booking.step === 3) booking.reset();
    const list = sections();
    const i = list.findIndex((s) => s.dataset.sec === id);
    if (i < 0) return;
    let top = i ? list[i].offsetTop + (id === 'booking' ? 22 : 70) : 0;
    if (id === 'av') top = Math.max(0, layout.current.playerTop - Math.max(96, (layout.current.height - q('.pwrap').offsetHeight) / 2));
    stage.travel(top);
  };
  const watch = () => { jump('av'); show.play(true); };

  // The crest, band and light lean after the mouse.
  const chase = () => {
    const m = pointer.current;
    m.x += (m.tx - m.x) * 0.11;
    m.y += (m.ty - m.y) * 0.11;
    if (!root.current || stage.isResting()) { m.frame = 0; return; }
    q('[data-bpx]').style.transform = `translate3d(${(m.x * -14).toFixed(2)}px,${(m.y * -7).toFixed(2)}px,0)`;
    q('[data-tilt]').style.transform = `rotateY(${(m.x * 11).toFixed(2)}deg) rotateX(${(m.y * -8).toFixed(2)}deg)`;
    q('[data-follow]').style.transform = `translate3d(${(((m.x + 1) / 2) * layout.current.width).toFixed(1)}px,${(((m.y + 1) / 2) * layout.current.height).toFixed(1)}px,0)`;
    m.frame = Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.002 ? requestAnimationFrame(chase) : 0;
  };
  const point = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm() || stage.isResting()) return;
    const r = root.current!.getBoundingClientRect();
    const m = pointer.current;
    m.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    m.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    if (!m.frame) m.frame = requestAnimationFrame(chase);
  };

  return (
    <div className="m d" ref={root} onKeyDown={(e) => { if (e.key === 'Escape' && show.theater) show.theaterOn(false); }} onPointerMove={point}>
      <canvas className="smk wipe" data-smk="wipe" aria-hidden="true" />
      <Header
        ref={header}
        onSection={jump}
        onBio={(i) => { setBio(i); jump('bio'); }}
        onDownloads={(i) => { setDl(i); jump('downloads'); }}
        onVideo={() => jump('av')}
        onAudio={() => q('[data-audio]').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })}
        onWatch={watch}
      />

      <div className="scroll" ref={scroller}>
        <main>
          <Ground />
          <div className="pin" data-sec="top"><div className="hero" data-hero>
            <div className="hbg" data-hbg />
            <div className="beam" style={css({ left: '6%', background: 'linear-gradient(180deg,rgba(220,230,255,.4),transparent 90%)', '--a': '-20deg', '--b': '6deg' })} />
            <div className="beam" style={css({ left: '34%', background: 'linear-gradient(180deg,rgba(255,60,66,.7),transparent 92%)', '--a': '16deg', '--b': '-12deg', animationDuration: '9s' })} />
            <div className="beam" style={css({ right: '24%', background: 'linear-gradient(180deg,rgba(255,50,58,.75),transparent 92%)', '--a': '14deg', '--b': '-9deg', animationDuration: '11s' })} />
            <div className="beam" style={css({ right: 0, background: 'linear-gradient(180deg,rgba(220,230,255,.32),transparent 90%)', '--a': '22deg', '--b': '2deg', animationDuration: '8s' })} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="bandw" data-band><div className="bpx" data-bpx><Image src="/images/band.webp" alt={bandAlt} width={1776} height={1003} sizes="83vw" loading="eager" /></div></div>
            <div className="follow" data-follow />
            <Embers count={22} start={3} step={41} spread={95} speed={[6, 7]} delay={1.3} drift={[47, 160]} />
            <div className="right" data-crest>
              <div style={{ width: '100%', perspective: 900 }}>
                <h1 className="crestw" data-tilt>
                  <Image data-in="0" src="/images/crest.webp" alt={crestAlt} width={1458} height={902} sizes="36vw" loading="eager" style={{ display: 'block', width: '100%' }} />
                  <span className="sweep" aria-hidden="true" />
                </h1>
              </div>
              <div data-in="1" style={{ display: 'flex', gap: 12, marginTop: 30 }}>
                <MetalButton variant="red" onClick={() => jump('booking')}>Booking &amp; contact</MetalButton>
                <MetalButton variant="dark" edge="#8a8f95" onClick={watch}><PlayIcon />Watch</MetalButton>
              </div>
            </div>
            <canvas className="smk front" data-smk="front" aria-hidden="true" />
            <canvas className="burn" data-burn="soft" aria-hidden="true" />
          </div></div>

          <section data-sec="bio"><div className="wrap">
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.15fr) minmax(0,1fr)', gap: 72, alignItems: 'start' }}>
              <div><h2 data-words><Word>Band</Word> <Word>bio</Word></h2><Rule /></div>
              <div>
                <Segmented labels={bio.map((b) => b.tab)} value={bioTab} onChange={setBio} style={{ margin: '14px 0 30px' }} />
                <Panes value={bioTab} className="lead" style={{ minHeight: 200 }}>{bio.map((b) => ({ node: b.text }))}</Panes>
              </div>
            </div>
            <div className="acc" data-rise role="group" aria-label="Line-up">
              {members.map((m, i) => (
                <button key={m.img} type="button" className={`am ${member === i ? 'on' : ''}`} onPointerEnter={() => setMember(i)} onFocus={() => setMember(i)} onClick={() => setMember(i)}>
                  <Image src={m.img} alt={m.alt} width={460} height={575} sizes="500px" />
                  <div><span className="nm">{m.name}</span><span className="rd">{m.role}</span></div>
                </button>
              ))}
            </div>
          </div></section>

          <section data-sec="av"><div className="wrap">
            <h2 data-words style={{ whiteSpace: 'nowrap' }}><Word>Audio</Word> <Word>/</Word> <Word>Video</Word></h2><Rule /><div style={{ height: 52 }} />
            <div className="pwrap"><Player show={show} wide /></div>
            <div className="trk2" data-audio><TrackList show={show} titleSize={28} /></div>
          </div></section>

          <section data-sec="reviews"><div className="wrap two">
            <div>
              <h2 data-words><Word>Reviews</Word></h2><Rule />
              <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 48 }}>
                <span className="cond" style={{ order: 2, fontSize: 26, color: '#c9cdd1' }}>{deck.position} of 3</span>
                <MetalButton variant="dark" edge="#7d8288" style={{ width: 170 }} onClick={deck.next}>Next <ArrowIcon /></MetalButton>
              </div>
            </div>
            <ReviewDeck deck={deck} />
          </div></section>

          <section data-sec="downloads"><div className="wrap">
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 48, marginBottom: 44 }}>
              <h2 data-words><Word>Downloads</Word></h2>
              <div style={{ flex: '0 0 440px', paddingBottom: 8 }}><Segmented labels={downloadTabs} value={dlTab} onChange={setDl} style={{ margin: 0 }} /></div>
            </div>
            <Rule /><div style={{ height: 40 }} />
            <Panes value={dlTab}>{[
              { className: 'bento', node: (
                <>
                  <div className="file" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div className="pic" style={{ flex: 1, minHeight: 420, background: '#0c0c0e' }}>
                      <div style={paperStyle(paper)} />
                      <Image src="/images/crest.webp" alt="Full logo" width={1458} height={902} sizes="50vw" style={{ position: 'absolute', inset: '48px 60px', width: 'calc(100% - 120px)', height: 'calc(100% - 96px)', objectFit: 'contain' }} />
                      <PaperToggle on={paper} toggle={() => setPaper(!paper)} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', alignItems: 'center' }}>
                      <div style={{ padding: '20px 26px' }}><span className="cond" style={{ fontSize: 30, display: 'block', fontWeight: 700 }}>Full logo</span><span style={{ color: '#a5aab0', fontSize: 17 }}>PNG, transparent, 1458 × 902</span></div>
                      <DownloadButton {...downloads.logo} withIcon />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gap: 18 }}>
                    <div className="file">
                      <div className="pic" style={{ height: 210, background: '#202226' }}><Image src="/images/wordmark.webp" alt="Wordmark" width={1458} height={599} sizes="34vw" style={{ width: '100%', height: '100%', padding: '30px 60px', objectFit: 'contain', display: 'block' }} /></div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 190px', alignItems: 'center' }}><div style={{ padding: '14px 24px' }}><span className="cond" style={{ fontSize: 26, display: 'block', fontWeight: 700 }}>Wordmark</span></div><DownloadButton {...downloads.wordmark} /></div>
                    </div>
                    <div className="file">
                      <div className="pic" style={{ height: 210 }}><Image src="/images/press.jpg" alt="Press photo of the band" width={1776} height={1003} sizes="34vw" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 45%', display: 'block' }} /></div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 190px', alignItems: 'center' }}><div style={{ padding: '14px 24px' }}><span className="cond" style={{ fontSize: 26, display: 'block', fontWeight: 700 }}>Press photo</span></div><DownloadButton {...downloads.photo} /></div>
                    </div>
                  </div>
                </>
              ) },
              { node: <PendingFiles files={musicFiles} /> },
              { node: <PendingFiles files={techFiles} /> },
            ]}</Panes>
          </div></section>

          <section data-sec="booking" style={{ marginTop: 170, padding: '150px 0 80px', isolation: 'isolate', overflow: 'hidden' }}>
            <div className="hbg" style={{ zIndex: -1, inset: 0, backgroundPosition: '50% 100%' }} />
            <div style={{ position: 'absolute', zIndex: -1, inset: 0, background: 'linear-gradient(180deg,rgba(7,7,8,.6),rgba(7,7,8,.1) 45%,rgba(7,7,8,.3) 78%,rgba(7,7,8,.88))' }} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="wrap" style={{ position: 'relative' }}>
              <div className="two" style={{ alignItems: 'start' }}>
                <div>
                  <h2 data-words style={{ fontSize: 'clamp(80px,8.8vw,136px)', lineHeight: 0.84 }}><Word>Bring</Word><br /><Word>the band</Word><br /><Word>to your</Word><br /><Word>stage</Word></h2>
                  <div data-rise className="cond" style={{ fontSize: 30, lineHeight: 1.45, marginTop: 44 }}>{contact.map((c) => <div key={c}>{c}</div>)}</div>
                </div>
                <div className="bcard" data-rise>
                  <span className="edge chrome" /><span className="fill" style={{ background: '#131416' }} />
                  <div style={{ position: 'absolute', inset: '0 0 auto', padding: '32px 38px 0' }}>
                    <span style={{ font: '700 50px/1 var(--font-display), serif' }}>{STEP_TITLES[booking.step]}</span>
                    <Ticks step={booking.step} gap={8} top={18} />
                  </div>
                  <BookingSteps booking={booking} doneLabel="Start again" onDone={booking.reset} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 120, paddingTop: 30, borderTop: '1px solid rgba(255,255,255,.28)' }}>
                <Image src="/images/wordmark.webp" alt="Dallas 1pm" width={1458} height={599} sizes="210px" style={{ height: 84, width: 'auto', display: 'block' }} />
                <span style={{ color: '#d0d4d8' }}>{disclaimer}</span>
              </div>
            </div>
          </section>
        </main>
      </div>
      <div className="prog" data-prog />
      <MiniPlayer show={show} />
    </div>
  );
}
