// Uploaded files: from Neon's file storage, or from MEDIA_DIR while developing.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { mediaDir, serve, storage } from '@/lib/server/files';

const types: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf' };

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (storage === 'bucket') return serve((await params).path.join('/'));
  if (storage !== 'folder') return new Response('Not found', { status: 404 });
  const root = path.resolve(mediaDir);
  const file = path.resolve(root, ...(await params).path);
  if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
  const s = await stat(file).catch(() => null);
  if (!s?.isFile()) return new Response('Not found', { status: 404 });
  const headers: Record<string, string> = { 'Content-Type': types[file.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', ...(file.startsWith(path.join(root, 'file') + path.sep) && { 'Content-Disposition': 'attachment' }) };
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  const from = range ? Number(range[1]) : 0;
  const to = range?.[2] ? Math.min(Number(range[2]), s.size - 1) : s.size - 1;
  if (from > to) return new Response(null, { status: 416 });
  headers['Content-Length'] = String(to - from + 1);
  if (range) headers['Content-Range'] = `bytes ${from}-${to}/${s.size}`;
  return new Response(Readable.toWeb(createReadStream(file, { start: from, end: to })) as ReadableStream, { status: range ? 206 : 200, headers });
}
