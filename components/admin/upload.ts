import type { Img } from '@/lib/content';
import { ending, endings, ruleFor, type Kind } from '@/lib/uploads';
import { api } from './api';

export type Storage = 'bucket' | 'folder' | 'none';
type Progress = (percent: number) => void;

const MB = 1024 * 1024;
export const ACCEPT: Record<Kind, string> = {
  image: 'image/jpeg,image/png,image/webp',
  audio: `${endings('audio').map((e) => `.${e}`).join(',')},audio/*`,
  video: 'video/mp4,video/webm,video/quicktime',
  file: endings('file').map((e) => `.${e}`).join(','),
};

export const sizeOf = (bytes: number) => (bytes >= MB ? `${(bytes / MB).toFixed(bytes >= 10 * MB ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Sends one file straight to storage and returns its address. */
export async function put(storage: Storage, kind: Kind, file: Blob, name: string, onProgress: Progress = () => {}, signal?: AbortSignal): Promise<string> {
  if (storage === 'none') throw new Error('File storage is not connected yet, so files cannot be added.');
  const rule = ruleFor(kind, name);
  if (!rule) throw new Error(kind === 'file' ? 'Downloads can be photos (JPG, PNG, WebP), SVG, PDF, video or MP3.' : 'This kind of file cannot be used here.');
  if (file.size > rule.mb * MB) throw new Error(`That file is ${sizeOf(file.size)}. The most this can take is ${rule.mb} MB.`);
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
  const safe = name.normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/-{2,}/g, '-').replace(/^[-.]+/, '').slice(-100) || 'file';
  const path = `${kind}/${id}/${safe}`;
  const lost = 'The upload did not go through. Check your connection and try again.';
  const to = storage === 'bucket' ? (await api<{ url: string }>('POST', 'upload', { path, type: rule.type, size: file.size })).url : `/api/admin/folder?path=${encodeURIComponent(path)}`;
  signal?.throwIfAborted();
  await new Promise<void>((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open('PUT', to);
    x.setRequestHeader('Content-Type', rule.type);
    x.upload.onprogress = (e) => onProgress((e.loaded / e.total) * 100);
    x.onload = () => (x.status === 200 ? ok() : fail(new Error(lost)));
    x.onerror = () => fail(new Error(lost));
    x.onabort = () => fail(new DOMException('', 'AbortError'));
    signal?.addEventListener('abort', () => x.abort());
    x.send(file);
  });
  return `/media/${path}`;
}

const UNREADABLE = 'This picture cannot be opened. Save it as a JPG or PNG and try again.';
export async function openImage(file: Blob): Promise<ImageBitmap> {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error(UNREADABLE); }
}

/** Draws an SVG at a good size. Some have no size of their own, which not every browser can draw. */
async function openSvg(file: Blob): Promise<ImageBitmap> {
  const svg = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement;
  const own = [parseFloat(svg.getAttribute('width') ?? ''), parseFloat(svg.getAttribute('height') ?? '')];
  const view = (svg.getAttribute('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const [w, h] = view.length === 4 && view[2] > 0 && view[3] > 0 ? view.slice(2) : own;
  if (svg.nodeName !== 'svg' || !(w > 0 && h > 0)) throw new Error('This SVG cannot be opened. Export it again and try once more.');
  if (view.length !== 4) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const k = 1400 / Math.max(w, h);
  svg.setAttribute('width', String(Math.round(w * k)));
  svg.setAttribute('height', String(Math.round(h * k)));
  const el = new Image();
  el.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  try { await el.decode(); return await createImageBitmap(el); } catch { throw new Error(UNREADABLE); } finally { URL.revokeObjectURL(el.src); }
}

/** Whether parts of the picture are see-through, as in a logo or a cut-out. */
export function seeThrough(picture: CanvasImageSource) {
  const c = new OffscreenCanvas(64, 64).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(picture, 0, 0, 64, 64);
  const { data } = c.getImageData(0, 0, 64, 64);
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear++;
  return clear > 40;
}

/** Packs a picture as WebP. Safari cannot do that itself, so it gets a converter. */
async function pack(canvas: HTMLCanvasElement, format: 'webp' | 'jpeg'): Promise<Blob> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, `image/${format}`, format === 'webp' ? 0.82 : 0.86));
  if (!blob) throw new Error('This picture is too large for this device. Try a smaller version.');
  if (blob.type === `image/${format}`) return blob;
  const { default: encode } = await import('@jsquash/webp/encode');
  return new Blob([await encode(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height), { quality: 82 })], { type: 'image/webp' });
}

/** Draws part of a picture at a sensible size for the web and packs it small. */
export async function render(picture: ImageBitmap, box: { x: number; y: number; w: number; h: number }, width: number, format: 'webp' | 'jpeg' = 'webp'): Promise<{ blob: Blob; w: number; h: number; ext: string }> {
  const w = Math.round(Math.min(width, box.w));
  const h = Math.round((w * box.h) / box.w);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  if (format === 'jpeg') { c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, w, h); }
  c.drawImage(picture, box.x, box.y, box.w, box.h, 0, 0, w, h);
  return { blob: await pack(canvas, format), w, h, ext: format === 'webp' ? 'webp' : 'jpg' };
}

const base = (name: string) => name.replace(/\.[^.]*$/, '');

/** Resizes and uploads a whole picture. */
export async function putImage(storage: Storage, file: Blob, name: string, onProgress?: Progress, width = 2000): Promise<Img & { alpha: boolean }> {
  const picture = await (ending(name) === 'svg' ? openSvg(file) : openImage(file));
  const alpha = seeThrough(picture);
  const r = await render(picture, { x: 0, y: 0, w: picture.width, h: picture.height }, width);
  picture.close();
  return { url: await put(storage, 'image', r.blob, `${base(name)}.${r.ext}`, onProgress), w: r.w, h: r.h, alpha };
}

const until = (el: HTMLMediaElement, event: string) => new Promise<void>((ok, fail) => {
  const timer = setTimeout(() => fail(new Error('slow')), 20000);
  el.addEventListener(event, () => { clearTimeout(timer); ok(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(timer); fail(new Error('unreadable')); }, { once: true });
});

/** Reads a song's length and the shape of its waveform. */
export async function readAudio(file: File): Promise<{ seconds: number; peaks: number[] }> {
  const el = new Audio();
  el.preload = 'metadata';
  el.src = URL.createObjectURL(file);
  try { await until(el, 'loadedmetadata'); } catch { throw new Error('This file does not play in a browser. Save it as an MP3 and try again.'); } finally { URL.revokeObjectURL(el.src); }
  const seconds = Number.isFinite(el.duration) ? el.duration : 0;
  let peaks: number[] = [];
  if (file.size < 40 * MB && seconds < 900) {
    try {
      const sound = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await file.arrayBuffer());
      const samples = sound.getChannelData(0);
      const step = Math.floor(samples.length / 50);
      const loud = Array.from({ length: 50 }, (_, i) => { let sum = 0, n = 0; for (let j = i * step; j < (i + 1) * step; j += 7) { sum += samples[j] ** 2; n++; } return Math.sqrt(sum / Math.max(1, n)); });
      const top = Math.max(...loud) || 1;
      peaks = loud.map((l) => Math.round((l / top) * 100));
    } catch { /* The waveform is a nicety; the song still plays. */ }
  }
  return { seconds, peaks };
}

/** Reads a video's length and takes a still from it. */
export async function readVideo(file: File): Promise<{ seconds: number; still: Blob | null }> {
  const el = document.createElement('video');
  el.muted = true;
  el.playsInline = true;
  el.preload = 'auto';
  el.src = URL.createObjectURL(file);
  try {
    await until(el, 'loadedmetadata');
    const seconds = Number.isFinite(el.duration) ? el.duration : 0;
    let still: Blob | null = null;
    try {
      const seeked = until(el, 'seeked');
      el.currentTime = Math.min(seconds * 0.2, 12);
      await seeked;
      const canvas = document.createElement('canvas');
      const k = Math.min(1, 1600 / el.videoWidth);
      canvas.width = el.videoWidth * k;
      canvas.height = el.videoHeight * k;
      canvas.getContext('2d')!.drawImage(el, 0, 0, canvas.width, canvas.height);
      still = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    } catch { /* No still: the band photo is shown instead. */ }
    return { seconds, still };
  } catch {
    throw new Error('This video does not play in a browser. Save it as an MP4 (H.264), or put it on YouTube and paste the link.');
  } finally { URL.revokeObjectURL(el.src); }
}
