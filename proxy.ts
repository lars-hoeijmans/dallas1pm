import { NextResponse, type NextRequest } from 'next/server';

// The admin panel lives under /admin, and on its own address: ADMIN_HOST, admin.<anything> or <name>-admin.vercel.app.
const chosen = process.env.ADMIN_HOST?.toLowerCase();
const isAdminHost = (host: string) => (chosen ? host === chosen : host.startsWith('admin.') || /^[a-z0-9-]+-admin\.vercel\.app$/.test(host));

export function proxy(request: NextRequest) {
  const host = (request.headers.get('host') ?? '').toLowerCase();
  const { pathname } = request.nextUrl;
  const inside = pathname === '/admin' || pathname.startsWith('/admin/');
  if (isAdminHost(host)) {
    if (inside) return NextResponse.next();
    const scheme = request.headers.get('x-forwarded-proto') ?? 'https';
    return NextResponse.redirect(`${scheme}://${host}${pathname === '/' ? '/admin' : `/admin${pathname}`}`);
  }
  // Once it has its own address, the panel is only there.
  if (inside && chosen) return NextResponse.redirect(`https://${chosen}${pathname}${request.nextUrl.search}`);
  return NextResponse.next();
}

export const config = { matcher: ['/', '/admin/:path*', '/login', '/setup', '/join/:path*'] };
