import Image from 'next/image';
import { embedOf } from '@/lib/content';
import { useContent } from '@/lib/ContentContext';
import type { Show } from '@/lib/useShow';
import { clamp, fmt } from '@/lib/util';
import { Morph } from './Icons';
import { Plate } from './Metal';

const stop = (e: React.PointerEvent) => e.stopPropagation();

/** The live video player: an uploaded file, a YouTube or Vimeo link, or a staged preview until there is one. */
export default function Player({ show, wide }: { show: Show; wide?: boolean }) {
  const { v, ui, drag, theater, muted, rate, refs, video } = show;
  const { hero } = useContent();
  const embed = video.kind === 'link' ? embedOf(video.url) : null;
  const still = video.poster;

  function ghost(el: Element, visible: boolean, f = 0) {
    const g = el.querySelector<HTMLElement>('[data-ghost]')!;
    g.style.opacity = visible ? '1' : '0';
    if (!visible) return;
    g.style.left = `${f * 100}%`;
    g.firstElementChild!.textContent = fmt(f * show.videoLength());
  }
  function down(e: React.PointerEvent<HTMLDivElement>) {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    show.patch({ drag: true });
    show.seekVideo(show.along(e, e.currentTarget));
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (show.drag) show.seekVideo(show.along(e, e.currentTarget));
    else if (e.pointerType === 'mouse') ghost(e.currentTarget, true, clamp(show.along(e, e.currentTarget)));
  }
  function up(e: React.PointerEvent) {
    e.stopPropagation();
    show.patch({ drag: false });
    show.wake();
  }
  function key(e: React.KeyboardEvent) {
    const d = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0;
    if (!d) return;
    e.preventDefault();
    show.stepVideo(d);
  }
  let lastWake = 0;
  function hover(e: React.PointerEvent) {
    if (e.pointerType !== 'mouse' || !v) return;
    const t = performance.now();
    if (!ui || t - lastWake > 300) { lastWake = t; show.wake(); }
  }

  return (
    <>
      {theater && <div className="shade" />}
      <div ref={refs.player} className={`pl ${v ? 'play' : ''} ${ui || !v ? '' : 'hideui'} ${theater ? 'th' : ''}`} role="group" aria-label="Live video" onPointerMove={hover}>
        <span className="edge chrome" />
        <div className="fill" style={{ background: '#000' }}>
          <div className="scene" onPointerUp={show.tap}>
            {still ? <Image className="still" src={still.url} alt="" width={still.w} height={still.h} sizes={wide ? '86vw' : '104vw'} /> : <>
              <div className="bg" />
              <Image src={hero.photo.url} alt="" width={hero.photo.w} height={hero.photo.h} sizes={wide ? '86vw' : '104vw'} />
            </>}
            {video.kind === 'file' && <video key={video.url} ref={refs.film} src={video.url} preload="metadata" playsInline onPlay={(e) => { e.currentTarget.classList.add('seen'); show.filmEvent(e); }} onPause={show.filmEvent} onEnded={show.filmEvent} onLoadedMetadata={show.filmEvent} />}
            <div className="flash" />
          </div>
          {embed && v && <iframe className="embed" src={embed} title={video.title || 'Live video'} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
          <div className="skip" data-skipl style={{ left: 0, clipPath: 'ellipse(100% 90% at 0 50%)' }}>10 s back</div>
          <div className="skip" data-skipr style={{ right: 0, clipPath: 'ellipse(100% 90% at 100% 50%)' }}>10 s ahead</div>
          {!(embed && v) && <div className="ui" onPointerUp={show.tap}>
            <div className="cond" style={{ position: 'absolute', left: wide ? 36 : 20, top: wide ? 26 : 16, right: 70, fontSize: wide ? 30 : 19, lineHeight: 1.15 }}>
              {video.title}
              <span style={{ display: 'block', fontSize: wide ? 19 : 15, fontWeight: 500, color: '#d0d4d8' }}>{video.venue}</span>
            </div>
            <button type="button" className={`big press ${v ? 'ison' : ''}`} onPointerUp={stop} onClick={() => show.play(!v)} aria-label={v ? 'Pause' : 'Play'}>
              <span className="edge chrome" /><span className="fill redfill" style={{ inset: 2 }} /><Plate kind={1} /><Morph />
            </button>
            {!embed && <><div ref={refs.scrub} className={`scrub ${drag ? 'drag' : ''}`} role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(video.seconds)} aria-valuenow={0} onPointerDown={down} onPointerMove={move} onPointerLeave={(e) => ghost(e.currentTarget, false)} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
              <div className="trk">
                <div className="snk scales" />
                <i style={{ position: 'absolute', left: '31%', top: 0, bottom: 0, width: 3, background: '#0a0a0b' }} />
                <i style={{ position: 'absolute', left: '68%', top: 0, bottom: 0, width: 3, background: '#0a0a0b' }} />
              </div>
              <div className="spear" style={{ top: 18 }}>
                <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M13 0 26 13 13 26 0 13z" fill="#0a0a0b" /><path d="M13 2.5 23.5 13H2.5z" fill="#f7f8f8" /><path d="M2.5 13h21L13 23.5z" fill="#8d9298" /><path d="M13 9l4 4-4 4-4-4z" fill="#d3121d" /></svg>
                <span ref={refs.bubble} className="bub">0:00</span>
              </div>
              <span className="ghost" data-ghost><b>0:00</b></span>
            </div>
            <div className="pc" onPointerUp={stop}>
              <span><span ref={refs.clock}>0:00</span><span style={{ color: '#c0c4c9' }}> / {fmt(video.seconds)}</span></span>
              <span style={{ flex: 1 }} />
              <button type="button" onClick={show.cycleRate} aria-label="Playback speed"><span style={{ whiteSpace: 'nowrap' }}>{rate}×</span></button>
              <button type="button" onClick={show.toggleMute} aria-label="Mute" aria-pressed={muted}>
                <svg width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true">
                  <path d="M1 7v6h4l6 5V2L5 7z" fill="#fff" />
                  {muted ? <path d="m15 7 7 7M22 7l-7 7" stroke="#ff4a50" /> : <path d="M15 6c2 2 2 6 0 8M18.5 3c4 4 4 10 0 14" />}
                </svg>
              </button>
              <button type="button" onClick={() => show.theaterOn(!theater)} aria-label={theater ? 'Close full screen' : 'Full screen'}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#fff" strokeWidth="2.2" aria-hidden="true"><path d={theater ? 'M7 1v6H1M13 1v6h6M7 19v-6H1M13 19v-6h6' : 'M1 7V1h6M13 1h6v6M1 13v6h6M19 13v6h-6'} /></svg>
              </button>
            </div></>}
          </div>}
        </div>
      </div>
    </>
  );
}
