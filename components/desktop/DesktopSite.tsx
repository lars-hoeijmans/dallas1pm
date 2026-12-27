'use client';

import Image from 'next/image';
import { Fragment, useCallback, useRef, useState } from 'react';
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
import { Cue, Embers, PlayIcon } from '../shared/Icons';
import Ground, { Rule } from '../shared/Ground';
import { MetalButton } from '../shared/Metal';
import Player from '../shared/Player';
import { Quote } from '../shared/ReviewDeck';
import { Panes, Segmented } from '../shared/Tabs';
import { MiniPlayer, TrackList } from '../shared/Tracks';
import Header, { type HeaderHandle } from './Header';

/** A title whose words rise out of their own line. */
const Title = ({ text }: { text: string }) => <h2 data-words>{text.trim().split(/\s+/).map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className="ln"><span>{w}</span></span></Fragment>)}</h2>;

/** Every section starts the same way: title on the left, its tabs on the right, the blade below. */
const Head = ({ title, children }: { title: string; children?: React.ReactNode }) => <><div className="head"><Title text={title} />{children}</div><Rule /></>;

export default function DesktopSite({ active }: { active: boolean }) {
  const content = useContent();
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HeaderHandle>(null);
  const [bioTab, setBio] = useState(0);
  const [dlTab, setDl] = useState(0);
  const [member, setMember] = useState(0);
  const booking = useBooking();
  const { hero, bio, members, contact, general, downloads } = content;
  const { av, video, tracks, reviews, groups } = visible(content);
  const layout = useRef({ height: 1, sections: [] as number[], current: -1 });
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
    }
    const cue = q('[data-cue]');
    cue.style.opacity = clamp(1 - p * 9).toFixed(2);
    cue.style.visibility = p < 0.11 ? '' : 'hidden';
    q('[data-hdr]').classList.toggle('tight', p > 0.4);
    stage.burn(p);
    let k = 0;
    l.sections.forEach((t, i) => { if (y + l.height * 0.45 >= t) k = i; });
    if (k !== l.current) { l.current = k; header.current?.setCurrent(k - 1); }
  };

  const measure = () => {
    const sc = scroller.current;
    if (!sc) return;
    layout.current = { height: sc.clientHeight, sections: sections().map((s) => s.offsetTop), current: -1 };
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
    stage.travel(i ? list[i].offsetTop + landing(id, true) : 0);
  };
  const watch = () => { jump('av'); show.play(true); };

  // The crest and band lean a little after the mouse.
  const chase = () => {
    const m = pointer.current;
    m.x += (m.tx - m.x) * 0.11;
    m.y += (m.ty - m.y) * 0.11;
    if (!root.current || stage.isResting()) { m.frame = 0; return; }
    q('[data-bpx]').style.transform = `translate3d(${(m.x * -6).toFixed(2)}px,${(m.y * -3).toFixed(2)}px,0)`;
    q('[data-tilt]').style.transform = `rotateY(${(m.x * 3).toFixed(2)}deg) rotateX(${(m.y * -2).toFixed(2)}deg)`;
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
        bio={bio.map((b) => b.tab)}
        groups={groups.map((g) => g.name)}
        has={{ video, tracks: tracks.length > 0, reviews: reviews.length > 0 }}
        onAudio={() => q('[data-audio]').scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })}
        onWatch={watch}
      />

      <div className="scroll" ref={scroller}>
        <main>
          <Ground />
          <div className="pin" data-sec="top"><div className="hero" data-hero>
            <div className="hbg dim" data-hbg />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="bandw" data-band style={css({ '--ar': (hero.photo.w / hero.photo.h).toFixed(3) })}><div className="bpx" data-bpx><Image src={hero.photo.url} alt={hero.alt} width={hero.photo.w} height={hero.photo.h} sizes="66vw" loading="eager" /></div></div>
            <Embers count={12} start={3} step={41} spread={95} speed={[6, 7]} delay={1.3} drift={[47, 160]} />
            <div className="right" data-crest>
              <div style={{ width: '100%', perspective: 900 }}>
                <h1 className="crestw" data-tilt>
                  <Image data-in="0" src="/images/crest.webp" alt={crestAlt} width={1458} height={902} sizes="31vw" loading="eager" style={{ display: 'block', width: '100%' }} />
                  <span className="sweep" aria-hidden="true" />
                </h1>
              </div>
              <div data-in="1" style={{ display: 'flex', gap: 12, marginTop: 24 }}>
                <MetalButton variant="red" onClick={() => jump('booking')}>{hero.book}</MetalButton>
                {video && <MetalButton variant="dark" edge="#8a8f95" onClick={watch}><PlayIcon />{hero.watch}</MetalButton>}
              </div>
            </div>
            <canvas className="smk front" data-smk="front" aria-hidden="true" />
            <Cue onClick={() => jump('bio')} />
            <canvas className="burn" data-burn="soft" aria-hidden="true" />
          </div></div>

          <section data-sec="bio"><div className="wrap">
            <Head title="Band bio"><Segmented labels={bio.map((b) => b.tab)} value={bioTab} onChange={setBio} /></Head>
            <Panes value={bioTab} className="lead cols">{bio.map((b) => ({ node: <Paragraphs text={b.text} /> }))}</Panes>
            {members.length > 0 && <div className={`acc ${members.length > 6 ? 'many' : ''}`} data-rise role="group" aria-label="Line-up" style={css({ '--n': members.length })}>
              {members.map((m, i) => (
                <button key={m.id} type="button" className={`am ${member === i ? 'on' : ''}`} onPointerEnter={() => setMember(i)} onFocus={() => setMember(i)} onClick={() => setMember(i)}>
                  <Image src={m.photo.url} alt={m.alt || m.name} width={460} height={575} sizes="340px" />
                  <div><span className="nm">{m.name}</span><span className="rd">{m.role}</span></div>
                </button>
              ))}
            </div>}
          </div></section>

          {av && <section data-sec="av"><div className="wrap">
            <Head title="Audio / Video" />
            <div className={`avg ${video && tracks.length ? 'both' : ''}`}>
              {video && <div className="pwrap" data-rise><Player show={show} wide /></div>}
              {tracks.length > 0 && <div data-audio><TrackList show={show} titleSize={19} /></div>}
            </div>
          </div></section>}

          {reviews.length > 0 && <section data-sec="reviews"><div className="wrap">
            <Head title="Reviews" />
            <div className="quotes" style={css({ '--n': Math.min(3, reviews.length) })}>{reviews.map((r) => <article key={r.id} className="rv" data-rise><Quote review={r} /></article>)}</div>
          </div></section>}

          {groups.length > 0 && <section data-sec="downloads"><div className="wrap">
            <Head title="Downloads"><Segmented labels={groups.map((g) => g.name)} value={dlTab} onChange={setDl} /></Head>
            <Panes value={dlTab} className="snug" style={{ marginTop: 28 }}>{groups.map((g) => ({ node: <FileGroup group={g} wide /> }))}</Panes>
          </div></section>}

          <section data-sec="booking" style={{ marginTop: 56, padding: '120px 0 44px', isolation: 'isolate', overflow: 'hidden' }}>
            <div className="hbg" style={{ zIndex: -1, inset: 0, backgroundPosition: '50% 100%' }} />
            <div style={{ position: 'absolute', zIndex: -1, inset: 0, background: 'linear-gradient(180deg,rgba(7,7,8,.7),rgba(7,7,8,.52) 45%,rgba(7,7,8,.62) 78%,rgba(7,7,8,.92))' }} />
            <canvas className="smk back" data-smk="back" aria-hidden="true" />
            <div className="wrap" style={{ position: 'relative' }}>
              <div className="two">
                <div>
                  <Title text={contact.heading} />
                  <div data-rise className="cond" style={{ fontSize: 19, lineHeight: 1.55, marginTop: 24 }}><ContactLines contact={contact} /></div>
                </div>
                <div className="bcard" data-rise>
                  <span className="edge chrome" /><span className="fill" style={{ background: '#131416' }} />
                  <div style={{ position: 'absolute', inset: '0 0 auto', padding: '20px 26px 0' }}>
                    <span style={{ font: '700 29px/1 var(--font-title), serif', letterSpacing: '-.015em' }}>{STEP_TITLES[booking.step]}</span>
                    <Ticks step={booking.step} gap={8} top={14} />
                  </div>
                  <BookingSteps booking={booking} doneLabel="Start again" onDone={booking.reset} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 96, paddingTop: 26, borderTop: '1px solid rgba(255,255,255,.14)' }}>
                <Image src="/images/wordmark.webp" alt="Dallas 1pm" width={1458} height={599} sizes="150px" style={{ height: 60, width: 'auto', display: 'block' }} />
                <span style={{ color: '#a5aab0', fontSize: 15 }}>{general.disclaimer}</span>
              </div>
            </div>
          </section>
        </main>
      </div>
      <MiniPlayer show={show} />
    </div>
  );
}
