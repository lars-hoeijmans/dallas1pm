import type { CSSProperties } from 'react';

export const EASE = 'cubic-bezier(.22,.9,.24,1)';
let quiet = false;
/** For the preview in the panel: the same page without things that keep moving, so it does not slow down typing next to it. */
export const keepStill = () => { quiet = true; document.documentElement.classList.add('still'); };
export const calm = () => quiet || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Style objects that carry CSS custom properties. */
export const css = (o: Record<string, string | number>) => o as CSSProperties;
