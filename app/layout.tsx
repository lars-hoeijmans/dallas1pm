import type { Metadata, Viewport } from 'next';
import { Barlow, Grenze, Barlow_Condensed, Grenze_Gotisch } from 'next/font/google';
import './globals.css';

const body = Barlow({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-body' });
const cond = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--font-cond' });
const read = Grenze({ subsets: ['latin'], weight: ['400', '500'], style: ['normal', 'italic'], variable: '--font-read' });
const title = Grenze({ subsets: ['latin'], weight: '700', variable: '--font-title' });
/** Only the panel still uses it, so the site doesn't fetch it ahead. */
const display = Grenze_Gotisch({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-display', preload: false });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
};

export const viewport: Viewport = { themeColor: '#070708', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${cond.variable} ${title.variable} ${display.variable} ${read.variable}`}>
      <body>{children}</body>
    </html>
  );
}
