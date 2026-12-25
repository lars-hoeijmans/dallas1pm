import 'server-only';
import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { del, issueSignedToken, list } from '@vercel/blob';
import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client';
import { Refused } from './auth';

/** Uploads go to Vercel Blob. On a developer's machine, MEDIA_DIR keeps them in a folder instead. */
export const mediaDir = process.env.VERCEL ? '' : process.env.MEDIA_DIR ?? '';
export const storage: 'blob' | 'folder' | 'none' = process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN ? 'blob' : mediaDir ? 'folder' : 'none';

const MB = 1024 * 1024;
const kinds: Record<string, { types: string[]; max: number }> = {
  image: { types: ['image/jpeg', 'image/png', 'image/webp'], max: 25 * MB },
  audio: { types: ['audio/mpeg', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/flac'], max: 100 * MB },
  video: { types: ['video/mp4', 'video/webm', 'video/quicktime'], max: 500 * MB },
  file: { types: ['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'application/pdf', 'application/zip', 'application/x-zip-compressed', 'application/postscript', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a', 'video/mp4', 'application/octet-stream'], max: 500 * MB },
};
const PATH = /^(image|audio|video|file)\/[a-z0-9]{10,}\/[a-zA-Z0-9._-]{1,120}$/;

function rules(pathname: string) {
  const m = PATH.exec(pathname);
  if (!m || /\.(html?|svg|xml|js|mjs|xhtml)$/i.test(pathname)) throw new Refused(400, 'That kind of file cannot be used here.');
  return kinds[m[1]];
}

/** Gives the browser a short-lived address it can upload this one file to. The caller has already checked who is asking. */
export async function signUpload(body: HandleUploadPresignedBody, request: Request) {
  if (body?.type !== 'blob.generate-presigned-url') throw new Refused(400, 'Unknown upload request.');
  return handleUploadPresigned({
    body,
    request,
    webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || 'unused', // no completion callbacks are accepted
    getSignedToken: async (pathname) => {
      const { types, max } = rules(pathname);
      const limits = { allowedContentTypes: types, maximumSizeInBytes: max, validUntil: Date.now() + 2 * 3600_000 };
      return { token: await issueSignedToken({ pathname, operations: ['put'], ...limits }), urlOptions: { ...limits, addRandomSuffix: false, allowOverwrite: false, cacheControlMaxAge: 31536000 } };
    },
  });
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
  if (storage === 'blob') {
    let cursor: string | undefined;
    do {
      const page = await list({ cursor, limit: 1000 });
      const old = page.blobs.filter((b) => PATH.test(b.pathname) && !used.has(b.url) && Date.now() - b.uploadedAt.getTime() > GRACE).map((b) => b.url);
      if (old.length) await del(old);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  } else if (storage === 'folder') {
    for (const f of await readdir(mediaDir, { recursive: true }).catch(() => [])) {
      const s = await stat(path.join(mediaDir, f));
      if (s.isFile() && PATH.test(f) && !used.has(`/media/${f}`) && Date.now() - s.mtimeMs > GRACE) await rm(path.join(mediaDir, f));
    }
  }
}
