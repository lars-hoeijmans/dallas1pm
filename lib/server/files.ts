import 'server-only';
import { createHash } from 'node:crypto';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AwsV4Signer } from 'aws4fetch';
import { Refused } from './auth';

/**
 * Uploads go to Neon Object Storage, which speaks S3. The bucket is private: visitors get files through /media.
 * On a developer's machine, MEDIA_DIR keeps them in a folder instead.
 */
export const mediaDir = process.env.VERCEL ? '' : process.env.MEDIA_DIR ?? '';
const endpoint = (process.env.AWS_ENDPOINT_URL_S3 ?? '').replace(/\/+$/, '');
const keys = { accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '', secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '' };
export const storage: 'bucket' | 'folder' | 'none' = endpoint && keys.accessKeyId && keys.secretAccessKey ? 'bucket' : mediaDir ? 'folder' : 'none';

const bucket = `${endpoint}/dallas1pm-media`;
// The address names the region. AWS_REGION may be the one the function itself runs in.
const region = /\.([a-z]{2}(?:-[a-z]+)+-\d)\.aws\./.exec(endpoint)?.[1] ?? process.env.AWS_REGION ?? 'us-east-1';

async function call(method: string, url: string, body?: string, headers: Record<string, string> = {}) {
  const signed = await new AwsV4Signer({ ...keys, region, service: 's3', method, url, headers, body }).sign();
  return fetch(signed.url, { method, headers: signed.headers, body, cache: 'no-store', signal: AbortSignal.timeout(20_000) });
}

/** An address that works for a while without a key. Headers given here have to be sent exactly as signed. */
async function presign(method: string, url: string, seconds: number, headers: Record<string, string> = {}) {
  const u = new URL(url);
  u.searchParams.set('X-Amz-Expires', String(seconds));
  return (await new AwsV4Signer({ ...keys, region, service: 's3', method, url: u.href, headers, signQuery: true, allHeaders: true }).sign()).url.href;
}

const CORS = '<CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><CORSRule><AllowedOrigin>*</AllowedOrigin><AllowedMethod>PUT</AllowedMethod><AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><MaxAgeSeconds>3600</MaxAgeSeconds></CORSRule></CORSConfiguration>';
let ready: Promise<void> | undefined;

/** Makes the bucket the first time, and lets browsers upload to it. */
function prepare() {
  return (ready ??= (async () => {
    const seen = await call('HEAD', bucket);
    if (seen.status === 404) {
      const made = await call('PUT', bucket);
      if (!made.ok && made.status !== 409) throw new Error(`Making the bucket failed: ${made.status} ${await made.text()}`);
    } else if (!seen.ok) throw new Error(`The bucket cannot be reached: ${seen.status}`);
    const cors = await call('PUT', `${bucket}?cors`, CORS, { 'Content-Type': 'application/xml', 'Content-MD5': createHash('md5').update(CORS).digest('base64') });
    if (!cors.ok) throw new Error(`Allowing uploads failed: ${cors.status} ${await cors.text()}`);
  })().catch((e) => { ready = undefined; throw e; }));
}

const MB = 1024 * 1024;
const kinds: Record<string, { types: string[]; max: number }> = {
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], max: 25 * MB },
  audio: { types: ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/flac'], max: 100 * MB },
  video: { types: ['video/mp4', 'video/webm', 'video/quicktime'], max: 100 * MB },
  file: { types: ['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'application/pdf', 'application/zip', 'application/x-zip-compressed', 'application/postscript', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'video/mp4', 'application/octet-stream'], max: 100 * MB },
};
const PATH = /^(image|audio|video|file)\/[a-z0-9]{10,}\/[a-zA-Z0-9._-]{1,120}$/;

function rules(pathname: string) {
  const m = PATH.exec(pathname);
  if (!m || /\.(html?|svg|xml|js|mjs|xhtml)$/i.test(pathname)) throw new Refused(400, 'That kind of file cannot be used here.');
  return kinds[m[1]];
}

/** Gives the browser a short-lived address it can upload this one file to. The caller has already checked who is asking. */
export async function signUpload(input: { path?: unknown; type?: unknown; size?: unknown }) {
  if (storage !== 'bucket') throw new Refused(404, 'Not available.');
  const pathname = String(input.path), type = String(input.type), size = Number(input.size);
  const { types, max } = rules(pathname);
  if (!types.includes(type)) throw new Refused(400, 'That kind of file cannot be used here.');
  if (!Number.isSafeInteger(size) || size < 1) throw new Refused(400, 'That file is empty.');
  if (size > max) throw new Refused(400, 'That file is too large.');
  try { await prepare(); } catch (e) { console.error('File storage', e); throw new Refused(502, 'The file storage does not answer. Try again in a few minutes.'); }
  return { url: await presign('PUT', `${bucket}/${pathname}`, 2 * 3600, { 'content-type': type, 'content-length': String(size) }) };
}

/**
 * Hands a file to a visitor. Pictures pass through here so the CDN keeps a copy and Neon sends each one
 * only now and then. Songs, videos and downloads are too big for that and come from Neon directly.
 */
export async function serve(pathname: string): Promise<Response> {
  const kind = PATH.exec(pathname)?.[1];
  if (!kind) return new Response('Not found', { status: 404 });
  const url = `${bucket}/${pathname}`;
  if (kind !== 'image') {
    const to = new URL(url);
    if (kind === 'file') to.searchParams.set('response-content-disposition', `attachment; filename="${pathname.split('/').pop()}"`);
    return new Response(null, { status: 302, headers: { Location: await presign('GET', to.href, 86400), 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } });
  }
  const got = await call('GET', url);
  if (!got.ok) {
    if (got.status !== 404) console.error('File storage', got.status, await got.text());
    return new Response('Not found', { status: got.status === 404 ? 404 : 502, headers: { 'Cache-Control': 'no-store' } });
  }
  const headers: Record<string, string> = { 'Content-Type': got.headers.get('content-type') ?? 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable' };
  const length = got.headers.get('content-length');
  if (length) headers['Content-Length'] = length;
  return new Response(got.body, { headers });
}

export async function saveToFolder(pathname: string, type: string, data: ArrayBuffer) {
  if (storage !== 'folder') throw new Refused(404, 'Not available.');
  const { types, max } = rules(pathname);
  if (!types.includes(type.split(';')[0])) throw new Refused(400, 'That kind of file cannot be used here.');
  if (data.byteLength > max) throw new Refused(400, 'That file is too large.');
  const target = path.join(mediaDir, pathname);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(data));
  return { url: `/media/${pathname}` };
}

// Long enough that a file in someone's unpublished draft is safe.
const GRACE = 21 * 86400_000;

export async function removeUnused(used: Set<string>) {
  if (storage === 'bucket') {
    let more = '';
    do {
      const page = await call('GET', `${bucket}?list-type=2&max-keys=1000${more && `&continuation-token=${encodeURIComponent(more)}`}`);
      if (page.status === 404) return; // nothing was ever uploaded
      if (!page.ok) throw new Error(`Listing files failed: ${page.status}`);
      const xml = await page.text();
      for (const [, item] of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
        const key = /<Key>([^<]+)<\/Key>/.exec(item)?.[1] ?? '';
        const age = Date.now() - Date.parse(/<LastModified>([^<]+)</.exec(item)?.[1] ?? '');
        if (PATH.test(key) && !used.has(`/media/${key}`) && age > GRACE) await call('DELETE', `${bucket}/${key}`);
      }
      more = /<NextContinuationToken>([^<]+)</.exec(xml)?.[1] ?? '';
    } while (more);
  } else if (storage === 'folder') {
    for (const f of await readdir(mediaDir, { recursive: true }).catch(() => [])) {
      const s = await stat(path.join(mediaDir, f));
      if (s.isFile() && PATH.test(f) && !used.has(`/media/${f}`) && Date.now() - s.mtimeMs > GRACE) await rm(path.join(mediaDir, f));
    }
  }
}
