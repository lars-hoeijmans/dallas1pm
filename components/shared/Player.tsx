import Image from 'next/image';
import { useState } from 'react';
import { embedOf } from '@/lib/content';
import { useContent } from '@/lib/ContentContext';
import type { Show } from '@/lib/useShow';
import { clamp, fmt } from '@/lib/util';
import { Morph } from './Icons';

const stop = (e: React.PointerEvent) => e.stopPropagation();

/** The live video player: an uploaded file, a YouTube or Vimeo link, or a staged preview until there is one. */
export default function Player({ show, wide }: { show: Show; wide?: boolean }) {
  const { v, ui, drag, theater, muted, rate, refs, video } = show;
  const { hero } = useContent();
  const embed = video.kind === 'link' ? embedOf(video.url) : null;
  const still = video.poster;
  // Until it has played, there is only the picture, its title and one button.
  const [begun, setBegun] = useState(false);
  if (v && !begun) setBegun(true);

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
  // A click plays and pauses. On a phone a tap shows the controls, once it has started.
  function press(e: React.PointerEvent) {
    if (e.button !== 0) return;
    if (e.pointerType === 'mouse' || !begun) show.play(!v);
    else show.tap(e);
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
      <div ref={refs.player} className={`pl ${begun ? 'begun' : ''} ${v ? 'play' : ''} ${ui || !v ? '' : 'hideui'} ${theater ? 'th' : ''}`} role="group" aria-label="Live video" onPointerMove={hover}>
        <div className="screen">
          <div className="scene" onPointerUp={press}>
            {still ? <Image className="still" src={still.url} alt="" width={still.w} height={still.h} sizes={wide ? '700px' : '104vw'} /> : <>
              <div className="bg" />
              <Image src={hero.photo.url} alt="" width={hero.photo.w} height={hero.photo.h} sizes={wide ? '700px' : '104vw'} />
            </>}
            {video.kind === 'file' && <video key={video.url} ref={refs.film} src={video.url} preload="metadata" playsInline onPlay={(e) => { e.currentTarget.classList.add('seen'); show.filmEvent(e); }} onPause={show.filmEvent} onEnded={show.filmEvent} onLoadedMetadata={show.filmEvent} />}
            <div className="flash" />
          </div>
          {embed && v && <iframe className="embed" src={embed} title={video.title || 'Live video'} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />}
          <div className="skip" data-skipl style={{ left: 0, clipPath: 'ellipse(100% 90% at 0 50%)' }}>10 s back</div>
          <div className="skip" data-skipr style={{ right: 0, clipPath: 'ellipse(100% 90% at 100% 50%)' }}>10 s ahead</div>
          {!(embed && v) && <div className="ui" onPointerUp={press}>
            <div className="cap cond"><span><b>{video.title}</b><i>{video.venue}</i></span>{video.seconds > 0 && <span>{fmt(video.seconds)}</span>}</div>
            <button type="button" className={`big press ${v ? 'ison' : ''}`} onPointerUp={stop} onClick={() => show.play(!v)} aria-label={v ? 'Pause' : 'Play'}><Morph /></button>
            {!embed && <div className="ctl">
              <div ref={refs.scrub} className={`scrub ${drag ? 'drag' : ''}`} role="slider" tabIndex={0} aria-label="Seek" aria-valuemin={0} aria-valuemax={Math.round(video.seconds)} aria-valuenow={0} onPointerDown={down} onPointerMove={move} onPointerLeave={(e) => ghost(e.currentTarget, false)} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
                <div className="trk"><div className="snk" /></div>
                <div className="knob"><i /><span ref={refs.bubble} className="bub">0:00</span></div>
                <span className="ghost" data-ghost><b>0:00</b></span>
              </div>
              <div className="pc" onPointerUp={stop}>
                <button type="button" className={v ? 'ison' : ''} onClick={() => show.play(!v)} aria-label={v ? 'Pause' : 'Play'}><Morph /></button>
                <span className="time"><span ref={refs.clock}>0:00</span> / {fmt(video.seconds)}</span>
                <button type="button" onClick={show.cycleRate} aria-label="Playback speed"><span style={{ whiteSpace: 'nowrap' }}>{rate}×</span></button>
                <button type="button" onClick={show.toggleMute} aria-label="Mute" aria-pressed={muted}>
                  <svg width="22" height="18" viewBox="0 0 24 20" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true">
                    <path d="M1 7v6h4l6 5V2L5 7z" fill="#fff" />
                    {muted ? <path d="m15 7 7 7M22 7l-7 7" /> : <path d="M15 6c2 2 2 6 0 8M18.5 3c4 4 4 10 0 14" />}
                  </svg>
                </button>
                <button type="button" onClick={() => show.theaterOn(!theater)} aria-label={theater ? 'Close full screen' : 'Full screen'}>
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#fff" strokeWidth="2.2" aria-hidden="true"><path d={theater ? 'M7 1v6H1M13 1v6h6M7 19v-6H1M13 19v-6h6' : 'M1 7V1h6M13 1h6v6M1 13v6h6M19 13v6h-6'} /></svg>
                </button>
              </div>
            </div>}
          </div>}
        </div>
      </div>
    </>
  );
}
