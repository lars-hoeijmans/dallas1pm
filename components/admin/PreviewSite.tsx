'use client';

import { useEffect, useRef, useState } from 'react';
import Site from '@/components/Site';
import { ContentProvider } from '@/lib/ContentContext';
import { visible, type Content } from '@/lib/content';

/** The public site, fed by the editor it sits next to. */
export default function PreviewSite() {
  const [content, setContent] = useState<Content | null>(null);
  const want = useRef<string | null>(null);
  const last = useRef('top');

  const go = () => {
    const at = want.current;
    const el = at && document.querySelector<HTMLElement>(`.m [data-sec="${at}"]`);
    if (!el) return;
    want.current = null;
    last.current = at;
    el.closest('.scroll')!.scrollTo({ top: at === 'top' ? 0 : el.offsetTop, behavior: 'instant' });
  };
  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== parent) return;
      if (e.data?.content) setContent(e.data.content);
      if (e.data?.at) { want.current = e.data.at; requestAnimationFrame(go); }
    };
    addEventListener('message', hear);
    parent.postMessage('preview-ready', location.origin);
    return () => removeEventListener('message', hear);
  }, []);
  // Lists that change length start the page again, so it goes back to the part being edited.
  const v = content && visible(content);
  const shape = content && v && [content.bio.length, content.members.length, v.tracks.length, v.reviews.length, v.groups.length, v.video, content.video.kind].join();
  useEffect(() => { want.current ??= last.current; const t = setTimeout(go, 400); return () => clearTimeout(t); }, [shape]);

  if (!content) return null;
  return <ContentProvider content={content} preview><Site key={shape} /></ContentProvider>;
}
