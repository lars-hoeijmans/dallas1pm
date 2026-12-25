import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { trackSeconds, video } from './content';
import { calm, clamp, fmt } from './util';
import type { Metal } from './metal';

const initial = { v: false, ui: true, drag: false, muted: false, rate: 1, theater: false, track: null as number | null, a: false };

/** The video player and the track list: one clock drives both, straight to the page. */
export function useShow(root: RefObject<HTMLDivElement | null>, metal: () => Metal | null) {
  const [state, setState] = useState(initial);
  const now = useRef(initial);
  const patch = useCallback((p: Partial<typeof initial>) => {
    now.current = { ...now.current, ...p };
    setState(now.current);
  }, []);

  const player = useRef<HTMLDivElement>(null);
  const scrub = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const videoAt = useRef(0);
  const audioAt = useRef(0);
  const hide = useRef(0);
  const lastTap = useRef(0);
  const portrait = useRef(false);

  const paintVideo = useCallback(() => {
    const t = fmt(videoAt.current);
    scrub.current?.style.setProperty('--p', (videoAt.current / video.seconds).toFixed(4));
    if (clock.current && clock.current.textContent !== t) {
      clock.current.textContent = t;
      if (bubble.current) bubble.current.textContent = t;
      scrub.current?.setAttribute('aria-valuenow', String(Math.floor(videoAt.current)));
      scrub.current?.setAttribute('aria-valuetext', t);
    }
  }, []);

  const paintAudio = useCallback(() => {
    const p = audioAt.current / trackSeconds;
    root.current?.querySelector<HTMLElement>(`[data-track="${now.current.track}"]`)?.style.setProperty('--p', p.toFixed(4));
    if (progress.current) progress.current.style.transform = `scaleX(${p.toFixed(4)})`;
  }, [root]);

  useEffect(() => {
    if (!state.v && !state.a) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const s = now.current;
      const m = metal();
      if (m) {
        const b = (t / 1000 % 1.72) / 1.72;
        m.flash = s.v ? (b < 0.12 ? 1 : b < 0.5 ? 0.22 : b < 0.62 ? 0.7 : 0.15) : 0;
        if (s.v && !m.raf) m.kick(1);
      }
      if (s.v && !s.drag) {
        videoAt.current += dt * s.rate;
        if (videoAt.current >= video.seconds) { videoAt.current = 0; patch({ v: false, ui: true }); }
        paintVideo();
      }
      if (s.a) {
        audioAt.current += dt;
        if (audioAt.current >= trackSeconds) { audioAt.current = 0; patch({ a: false }); }
        paintAudio();
      }
      if (now.current.v || now.current.a) frame = requestAnimationFrame(step);
    });
    return () => { cancelAnimationFrame(frame); const m = metal(); if (m) m.flash = 0; };
  }, [state.v, state.a, metal, patch, paintVideo, paintAudio]);

  useEffect(() => () => clearTimeout(hide.current), []);

  /** Show the controls, then tuck them away while the video plays. */
  const wake = useCallback(() => {
    clearTimeout(hide.current);
    patch({ ui: true });
    hide.current = window.setTimeout(() => { if (now.current.v && !now.current.drag) patch({ ui: false }); }, 2400);
  }, [patch]);

  const seekVideo = useCallback((f: number) => { videoAt.current = clamp(f) * video.seconds; paintVideo(); }, [paintVideo]);

  /** Pointer position along an element, also when full screen is turned on its side. */
  const along = (e: { clientX: number; clientY: number }, el: Element) => {
    const r = el.getBoundingClientRect();
    return now.current.theater && portrait.current ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  };

  return {
    ...state,
    refs: { player, scrub, clock, bubble, progress },
    patch,
    wake,
    seekVideo,
    along,
    stepVideo: (seconds: number) => seekVideo((videoAt.current + seconds) / video.seconds),
    play(on: boolean) { patch({ v: on, ui: true, a: on ? false : now.current.a }); wake(); },
    cycleRate() { patch({ rate: now.current.rate === 1 ? 1.5 : now.current.rate === 1.5 ? 2 : 1 }); wake(); },
    toggleMute() { patch({ muted: !now.current.muted }); wake(); },
    toggleTrack(i: number) {
      if (now.current.track === i) patch({ a: !now.current.a, v: false, ui: true });
      else { audioAt.current = 0; flushSync(() => patch({ track: i, a: true, v: false, ui: true })); paintAudio(); }
    },
    seekTrack(f: number) { audioAt.current = clamp(f, 0, 0.999) * trackSeconds; paintAudio(); },
    closeTrack: () => patch({ a: false, track: null }),
    /** A tap hides or shows the controls; a double tap on a side skips ten seconds. */
    tap(e: React.PointerEvent) {
      const el = player.current!;
      const f = along(e, el);
      const t = performance.now();
      if (t - lastTap.current < 280 && (f < 0.4 || f > 0.6)) {
        lastTap.current = 0;
        const back = f < 0.4;
        seekVideo((videoAt.current + (back ? -10 : 10)) / video.seconds);
        el.querySelector(back ? '[data-skipl]' : '[data-skipr]')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' });
        wake();
        return;
      }
      lastTap.current = t;
      if (!now.current.v) return;
      if (now.current.ui) { clearTimeout(hide.current); patch({ ui: false }); } else wake();
    },
    theaterOn(on: boolean) {
      const pl = player.current!;
      const a = pl.getBoundingClientRect();
      const easing = 'cubic-bezier(.32,.72,0,1)';
      portrait.current = innerHeight > innerWidth;
      const w = portrait.current ? innerHeight : innerWidth;
      const h = portrait.current ? innerWidth : innerHeight;
      const rot = portrait.current ? 90 : 0;
      pl.style.setProperty('--tw', `${w}px`);
      pl.style.setProperty('--thh', `${h}px`);
      pl.style.setProperty('--rot', `${rot}deg`);
      flushSync(() => patch({ theater: on, ui: true }));
      wake();
      if (calm()) return;
      if (on) {
        pl.animate([{ transform: `translate(calc(-50% + ${a.left + a.width / 2 - innerWidth / 2}px), calc(-50% + ${a.top + a.height / 2 - innerHeight / 2}px)) rotate(0deg) scale(${a.width / w})` }, { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1)` }], { duration: 520, easing });
      } else {
        const b = pl.getBoundingClientRect();
        pl.animate([{ transform: `translate(${innerWidth / 2 - b.left - b.width / 2}px,${innerHeight / 2 - b.top - b.height / 2}px) rotate(${rot}deg) scale(${w / b.width})`, zIndex: 60 }, { transform: 'none', zIndex: 60 }], { duration: 460, easing });
      }
    },
  };
}

export type Show = ReturnType<typeof useShow>;
