'use client';

import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { isTodo, type Img } from '@/lib/content';
import { say } from './api';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { useAdmin } from './store';
import type { Kind } from '@/lib/uploads';
import { ACCEPT, openImage, put, putImage, render } from './upload';

type TextProps = { label: string; value: string; onChange: (v: string) => void; max: number; hint?: ReactNode; example?: string; rows?: number; type?: 'text' | 'email' | 'tel' | 'url' };

/** A labelled text field. Text that is still a [placeholder] shows as an empty field with a hint in it. */
export function Text({ label, value, onChange, max, hint, example, rows, type = 'text' }: TextProps) {
  const id = useId();
  const todo = isTodo(value);
  const shown = todo ? '' : value;
  const p = { id, value: shown, maxLength: max, placeholder: todo ? value.trim().slice(1, -1) : example, 'aria-describedby': hint ? `${id}h` : undefined, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) };
  return (
    <div className="field">
      <label htmlFor={id}>{label}{todo && <em className="todo">To fill in</em>}</label>
      {rows ? <textarea rows={rows} {...p} /> : <input type={type} autoComplete="off" {...p} />}
      {(hint || shown.length > max * 0.8) && <small id={`${id}h`}>{hint}{shown.length > max * 0.8 && <span className="count">{max - shown.length} left</span>}</small>}
    </div>
  );
}

export function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch"><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /><i aria-hidden="true" /><span>{label}{hint && <small>{hint}</small>}</span></label>
  );
}

export const Card = ({ title, about, children, side }: { title?: string; about?: ReactNode; children: ReactNode; side?: ReactNode }) => (
  <section className="card">{title && <header><div><h2>{title}</h2>{about && <p>{about}</p>}</div>{side}</header>}{children}</section>
);

/** Pick a file by button or by dropping it. */
export function Picker({ kind, onFile, children, busy, percent, big, onCancel }: { kind: Kind; onFile: (f: File) => void; children: ReactNode; busy?: boolean; percent?: number; big?: boolean; onCancel?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f && !busy) onFile(f); };
  return (
    <div className={`picker ${big ? 'big' : ''} ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <button type="button" className={big ? 'drop' : 'btn'} disabled={busy} onClick={() => input.current!.click()}>
        <Icon name="upload" size={big ? 28 : 20} /><span>{busy ? (percent ? `Uploading ${Math.round(percent)}%` : 'Getting it ready…') : children}</span>
      </button>
      {busy && <div className="bar" role="progressbar" aria-valuenow={Math.round(percent ?? 0)} aria-label="Upload"><i style={{ width: `${percent ?? 0}%` }} /></div>}
      {busy && onCancel && <button type="button" className="link" onClick={onCancel}>Cancel</button>}
      <input ref={input} type="file" accept={ACCEPT[kind]} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
    </div>
  );
}

/** Runs an upload with progress, cancelling and a readable error. */
export function useUpload() {
  const { toast } = useAdmin();
  const [state, setState] = useState<{ busy: boolean; percent: number }>({ busy: false, percent: 0 });
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  async function run(work: (progress: (p: number) => void, signal: AbortSignal) => Promise<void>) {
    stop.current = new AbortController();
    setState({ busy: true, percent: 0 });
    try { await work((percent) => setState({ busy: true, percent }), stop.current.signal); } catch (e) { if ((e as Error).name !== 'AbortError') toast(say(e), { bad: true }); }
    setState({ busy: false, percent: 0 });
  }
  return { ...state, run, cancel: () => stop.current?.abort() };
}

type PhotoProps = {
  label: string; value: Img | null; onChange: (v: Img | null, info?: { alpha: boolean }) => void; hint?: ReactNode;
  /** Width divided by height, when the site needs a fixed shape. Opens the crop window. */
  shape?: number; width?: number; button?: string; clear?: string; checkCutout?: boolean;
  /** Link previews in chat apps are safest as JPG. Everything on the site is WebP. */
  format?: 'webp' | 'jpeg';
};

export function Photo({ label, value, onChange, hint, shape, width = 2000, button, clear, checkCutout, format }: PhotoProps) {
  const { storage, toast } = useAdmin();
  const up = useUpload();
  const [crop, setCrop] = useState<{ picture: ImageBitmap; name: string } | null>(null);

  const pick = (file: File) => up.run(async (progress) => {
    if (shape) { setCrop({ picture: await openImage(file), name: file.name }); return; }
    const { alpha, ...picture } = await putImage(storage, file, file.name, progress, width);
    onChange(picture, { alpha });
    if (checkCutout && !alpha) toast('This photo still has its background, so it shows as a rectangle. A cut-out PNG looks best here.', { bad: true });
  });
  const cropped = (box: { x: number; y: number; w: number; h: number }) => {
    const { picture, name } = crop!;
    setCrop(null);
    up.run(async (progress) => {
      const r = await render(picture, box, width, format);
      const url = await put(storage, 'image', r.blob, `${name.replace(/\.[^.]*$/, '')}.${r.ext}`, progress);
      picture.close();
      onChange({ url, w: r.w, h: r.h });
    });
  };

  return (
    <div className="field photo">
      <span className="label">{label}</span>
      <div className="photo-in">
        {value && <div className="thumb" style={{ aspectRatio: shape ?? value.w / value.h }}><img src={value.url} alt="" /></div>}
        <div className="photo-side">
          <div className="row wrap">
            <Picker kind="image" onFile={pick} busy={up.busy} percent={up.percent}>{button ?? (value ? 'Change photo' : 'Add a photo')}</Picker>
            {value && clear && !up.busy && <button type="button" className="btn quiet" onClick={() => onChange(null)}>{clear}</button>}
          </div>
          {hint && <small>{hint}</small>}
        </div>
      </div>
      <Dialog open={crop !== null} onClose={() => setCrop(null)} title="Place the photo">{crop && <Cropper picture={crop.picture} shape={shape!} onDone={cropped} onCancel={() => setCrop(null)} />}</Dialog>
    </div>
  );
}

/** Drag to move, pinch, scroll or slide to zoom. */
function Cropper({ picture, shape, onDone, onCancel }: { picture: ImageBitmap; shape: number; onDone: (box: { x: number; y: number; w: number; h: number }) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const view = useRef({ x: 0.5, y: 0.4, zoom: 1 });
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  // The largest box of the right shape that fits the picture.
  const full = picture.width / picture.height > shape ? { w: picture.height * shape, h: picture.height } : { w: picture.width, h: picture.width / shape };

  const box = () => {
    const v = view.current;
    const w = full.w / v.zoom, h = full.h / v.zoom;
    v.x = Math.min(1 - w / picture.width / 2, Math.max(w / picture.width / 2, v.x));
    v.y = Math.min(1 - h / picture.height / 2, Math.max(h / picture.height / 2, v.y));
    return { x: v.x * picture.width - w / 2, y: v.y * picture.height - h / 2, w, h };
  };
  const draw = () => {
    const c = canvas.current!;
    const b = box();
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(picture, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
    g.strokeStyle = 'rgba(255,255,255,.28)';
    g.beginPath();
    for (const t of [1 / 3, 2 / 3]) { g.moveTo(c.width * t, 0); g.lineTo(c.width * t, c.height); g.moveTo(0, c.height * t); g.lineTo(c.width, c.height * t); }
    g.stroke();
  };
  const zoomTo = (z: number) => { view.current.zoom = Math.min(4, Math.max(1, z)); setZoom(view.current.zoom); draw(); };
  useEffect(() => {
    draw();
    const el = canvas.current!;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomTo(view.current.zoom * Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const nudge = (dx: number, dy: number) => { const b = box(); view.current.x -= (dx * b.w) / picture.width; view.current.y -= (dy * b.h) / picture.height; draw(); };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const all = fingers.current;
    const was = all.get(e.pointerId);
    if (!was) return;
    const r = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX, y: e.clientY };
    if (all.size === 2) {
      const other = [...all.entries()].find(([k]) => k !== e.pointerId)![1];
      const d = (a: typeof at, b: typeof at) => Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(view.current.zoom * (d(at, other) / Math.max(1, d(was, other))));
    }
    nudge((at.x - was.x) / r.width / all.size, (at.y - was.y) / r.height / all.size);
    all.set(e.pointerId, at);
  };
  const lift = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);
  const keys: Record<string, [number, number]> = { ArrowLeft: [0.03, 0], ArrowRight: [-0.03, 0], ArrowUp: [0, 0.03], ArrowDown: [0, -0.03] };

  return (
    <div className="cropper">
      <canvas ref={canvas} width={560} height={Math.round(560 / shape)} style={{ aspectRatio: shape }} tabIndex={0} role="img" aria-label="Photo to place. Drag it, or use the arrow keys."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift}
        onKeyDown={(e) => { const k = keys[e.key]; if (k) { e.preventDefault(); nudge(...k); } }} />
      <label className="zoom"><span>Zoom</span><input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} /></label>
      <p className="muted">Drag the photo so the face sits in the top half.</p>
      <div className="row end"><button type="button" className="btn" onClick={onCancel}>Cancel</button><button type="button" className="btn red" onClick={() => onDone(box())}>Use this photo</button></div>
    </div>
  );
}

let serial = 0;
export const freshId = () => `${Date.now().toString(36)}${(serial++).toString(36)}`;

type ListProps<T> = { items: T[]; onChange: (items: T[]) => void; max: number; noun: string; name: (item: T) => string; make: () => T; add: string; children: (item: T, change: (part: Partial<T>) => void) => ReactNode; empty?: string };

/** Items that can be added, moved and removed. A removed item can be brought back. */
export function List<T extends { id: string }>({ items, onChange, max, noun, name, make, add, children, empty }: ListProps<T>) {
  const { toast } = useAdmin();
  const now = useRef({ items, onChange });
  now.current = { items, onChange };
  const box = useRef<HTMLOListElement>(null);
  const move = (i: number, by: number) => { const next = [...items]; const [it] = next.splice(i, 1); next.splice(i + by, 0, it); onChange(next); };
  const title = (it: T, i: number) => { const n = name(it); return n && !isTodo(n) ? n : `${noun} ${i + 1}`; };
  const remove = (i: number) => {
    const gone = items[i];
    onChange(items.filter((_, j) => j !== i));
    toast(`${title(gone, i)} removed.`, { action: { label: 'Undo', run: () => { const l = [...now.current.items]; l.splice(i, 0, gone); now.current.onChange(l); } } });
  };
  const append = () => {
    onChange([...items, make()]);
    requestAnimationFrame(() => { const li = box.current?.lastElementChild; li?.scrollIntoView({ block: 'center', behavior: 'smooth' }); li?.querySelector<HTMLElement>('input:not([type=file]),textarea')?.focus({ preventScroll: true }); });
  };
  return (
    <>
      {!items.length && <p className="empty">{empty ?? 'Nothing here yet.'}</p>}
      <ol className="list" ref={box}>
        {items.map((it, i) => (
          <li key={it.id} className="item">
            <div className="item-top">
              <strong>{title(it, i)}</strong>
              <button type="button" className="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${title(it, i)} up`}><Icon name="up" /></button>
              <button type="button" className="icon" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${title(it, i)} down`}><Icon name="down" /></button>
              <button type="button" className="icon" onClick={() => remove(i)} aria-label={`Remove ${title(it, i)}`}><Icon name="bin" /></button>
            </div>
            {children(it, (part) => now.current.onChange(now.current.items.map((x) => (x.id === it.id ? { ...x, ...part } : x))))}
          </li>
        ))}
      </ol>
      {items.length < max ? <button type="button" className="btn add" onClick={append}><Icon name="plus" size={20} />{add}</button> : <p className="muted">That is the most that fits here ({max}).</p>}
    </>
  );
}
