'use client';

import { useEffect } from 'react';

const tell = (what: object) => { try { navigator.sendBeacon('/api/visit', JSON.stringify(what)); } catch { /* Not worth bothering anyone. */ } };
export const countDownload = (file: string) => tell({ file });

/** Counts a visit, once the page is up and has nothing better to do. */
export default function Count() {
  useEffect(() => {
    if (navigator.webdriver) return;
    const timer = setTimeout(() => {
      let from = '';
      try { const host = new URL(document.referrer).hostname; if (host !== location.hostname) from = host; } catch { /* No referrer. */ }
      tell({ from });
    }, 1500);
    return () => clearTimeout(timer);
  }, []);
  return null;
}
