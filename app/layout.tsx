import type { Metadata, Viewport } from 'next';
import { Barlow, Grenze, Barlow_Condensed, Grenze_Gotisch } from 'next/font/google';
import './globals.css';

const body = Barlow({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-body' });
const cond = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--font-cond' });
const read = Grenze({ subsets: ['latin'], weight: ['400', '500'], style: ['normal', 'italic'], variable: '--font-read' });
const display = Grenze_Gotisch({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-display' });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const title = 'Dallas 1pm, Dutch Saxon Tribute';
const description = 'Dallas 1pm is a Dutch tribute to Saxon. Watch, listen, download the press kit and book the band.';

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : 'http://localhost:3000'),
  title,
  description,
  openGraph: { title, description, type: 'website', images: [{ url: '/images/share.jpg', width: 1200, height: 630, alt: 'Dallas 1pm live on stage, next to the band logo' }] },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#070708', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${cond.variable} ${display.variable} ${read.variable}`}>
      <body>{children}</body>
    </html>
  );
}
