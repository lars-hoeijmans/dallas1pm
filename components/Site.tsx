'use client';

import { useEffect, useRef, useState } from 'react';
import DesktopSite from './desktop/DesktopSite';
import MobileSite from './mobile/MobileSite';

/**
 * The design has a desktop and a mobile layout. Both are in the server HTML and CSS
 * shows the right one; once the browser has measured, only that one stays.
 */
export default function Site() {
  const outer = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'both' | 'desktop' | 'mobile'>('both');

  useEffect(() => {
    // No width means it is out of sight, as the preview in the panel can be.
    const fit = () => outer.current?.offsetWidth && setView(outer.current.offsetWidth >= 1000 ? 'desktop' : 'mobile');
    const ro = new ResizeObserver(fit);
    ro.observe(outer.current!);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={outer} style={{ width: '100%', background: '#070708' }}>
      {view !== 'mobile' && <div key="desktop" className="view-desktop"><DesktopSite active={view === 'desktop'} /></div>}
      {view !== 'desktop' && <div key="mobile" className="view-mobile"><MobileSite active={view === 'mobile'} /></div>}
    </div>
  );
}
