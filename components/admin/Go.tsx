'use client';

import type { AnchorHTMLAttributes } from 'react';

/** A link inside the panel. Everything is already here, so it only changes the address. */
export function Go({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...rest} href={href} onClick={(e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (href !== location.pathname) window.history.pushState(null, '', href);
  }} />;
}
