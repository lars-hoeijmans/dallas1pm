// "View the site" from the panel. On the panel's own address the site is somewhere else.
export function GET(request: Request) {
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL: main } = process.env;
  const host = request.headers.get('host') ?? '';
  const away = main && main !== host && process.env.VERCEL_ENV === 'production' ? `https://${main}/` : '/';
  return new Response(null, { status: 307, headers: { Location: SITE_URL || away } });
}
