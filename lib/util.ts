import type { CSSProperties } from 'react';

export const EASE = 'cubic-bezier(.22,.9,.24,1)';
let quiet = false;
/** For the preview in the panel: the same page without things that keep moving, so it does not slow down typing next to it. */
export const keepStill = () => { quiet = true; document.documentElement.classList.add('still'); };
export const calm = () => quiet || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Where a part of the site comes to rest when you jump to it, counted from its own top, so the bar never covers its title. */
export const landing = (id: string, wide: boolean) => (id === 'top' ? 0 : wide ? (id === 'booking' ? -14 : -4) : id === 'bio' ? -44 : 24);
/** Style objects that carry CSS custom properties. */
export const css = (o: Record<string, string | number>) => o as CSSProperties;
