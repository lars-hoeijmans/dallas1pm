import type { Metadata, Viewport } from 'next';
import './admin.css';

export const metadata: Metadata = { title: { default: 'Dallas 1pm admin', template: '%s · Dallas 1pm admin' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#161517', width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function AdminLayout({ children }: { children: React.ReactNode }) { return children; }
