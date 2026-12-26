'use client';

import { useEffect, useRef, useState } from 'react';
import Site from '@/components/Site';
import { ContentProvider } from '@/lib/ContentContext';
import { keepStill, landing } from '@/lib/util';
import { visible, type Content } from '@/lib/content';

/** The public site, fed by the editor it sits next to. */
export default function PreviewSite() {
  const [content, setContent] = useState<Content | null>(null);
  const at = useRef('top');
  const timers = useRef<number[]>([]);

  // The page settles in steps (one of two layouts goes, photos and fonts come in), so it is put in place a few times.
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const settle = () => {
    stop();
    timers.current = [0, 120, 400, 900, 1600].map((ms) => window.setTimeout(() => {
      const el = [...document.querySelectorAll<HTMLElement>(`.m [data-sec="${at.current}"]`)].find((e) => e.offsetHeight);
      const sc = el?.closest('.scroll');
      const top = at.current === 'top' ? 0 : (el?.offsetTop ?? 0) + landing(at.current, Boolean(el?.closest('.d')));
      if (sc && Math.abs(sc.scrollTop - top) > 2) sc.scrollTo({ top, behavior: 'instant' });
    }, ms));
  };
  useEffect(() => {
    keepStill();
    const hear = (e: MessageEvent) => {
      // Only the origin is checked: Safari names the wrong window as the sender. Nothing else can frame this page.
      if (e.origin !== location.origin) return;
      if (e.data?.content) setContent(e.data.content);
      if (e.data?.at) { at.current = e.data.at; settle(); }
    };
    addEventListener('message', hear);
    // Whoever scrolls the preview themselves is left alone.
    const own = ['wheel', 'touchstart', 'pointerdown'] as const;
    own.forEach((n) => addEventListener(n, stop, { passive: true }));
    parent.postMessage('preview-ready', location.origin);
    return () => { removeEventListener('message', hear); own.forEach((n) => removeEventListener(n, stop)); stop(); };
  }, []);
  // Lists that change length start the page again, so it goes back to the part being edited.
  const v = content && visible(content);
  const shape = content && v && [content.bio.length, content.members.length, v.tracks.length, v.reviews.length, v.groups.length, v.video, content.video.kind].join();
  useEffect(() => { if (shape) settle(); }, [shape]);

  if (!content) return null;
  return <ContentProvider content={content} preview><Site key={shape} /></ContentProvider>;
}
