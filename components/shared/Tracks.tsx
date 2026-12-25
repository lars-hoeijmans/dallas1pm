import type { Show } from '@/lib/useShow';
import { fmt } from '@/lib/util';
import { Morph } from './Icons';

/** The shape of a track: measured from the audio when it was uploaded, or a stand-in. */
function wave(peaks: number[], seed: number) {
  let d = '';
  for (let i = 0; i < 50; i++) {
    const y = peaks.length === 50 ? 2 + peaks[i] * 0.25 : Math.min(5 + 21 * Math.abs(Math.sin(i * 0.55 + seed) * Math.cos(i * 0.19 * (seed + 1))) + 3 * ((i * 7 + seed * 5) % 3), 27);
    d += `M${i * 4 + 2} ${(28 - y).toFixed(1)}V${(28 + y).toFixed(1)}`;
  }
  return d;
}

export function TrackList({ show, titleSize }: { show: Show; titleSize: number }) {
  const seek = (e: React.PointerEvent) => {
    if (e.type !== 'pointerdown' && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    show.seekTrack((e.clientX - r.left) / r.width);
  };
  return show.tracks.map((t, i) => {
    const on = show.track === i;
    const shape = wave(t.peaks, (i % 4) + 1);
    return (
      <div key={t.id} className={`trow ${on ? 'on' : ''} ${on && show.a ? 'ison' : ''}`} data-track={i} data-rise>
        <button type="button" className="press" onClick={() => show.toggleTrack(i)} aria-label={`${on && show.a ? 'Pause' : 'Play'} track ${i + 1}`}>
          <span className="pbtn"><span className="edge" style={{ background: on ? '#d8434b' : '#565b61' }} /><span className="fill" style={{ background: on ? '#b80f19' : '#121315' }} /><Morph /></span>
          <span className="cond" style={{ flex: 1, fontSize: titleSize }}>{t.title}</span>
          <span style={{ color: '#a5aab0', fontSize: 15 }}>{t.seconds ? fmt(t.seconds) : '[0:00]'}</span>
        </button>
        <div className="wv"><div>
          <div className="bars" onPointerDown={seek} onPointerMove={seek}>
            <svg viewBox="0 0 200 56" preserveAspectRatio="none" aria-hidden="true"><path d={shape} stroke="#54585e" strokeWidth="2.2" /></svg>
            <svg className="snk" viewBox="0 0 200 56" preserveAspectRatio="none" aria-hidden="true"><path d={shape} stroke="#ff3b41" strokeWidth="2.2" /></svg>
          </div>
        </div></div>
      </div>
    );
  });
}

/** The small bar that follows you while a track is loaded. */
export function MiniPlayer({ show, hidden }: { show: Show; hidden?: boolean }) {
  const on = show.track !== null && !hidden;
  return (
    <div className={`mini ${on ? 'on' : ''} ${on && show.a ? 'run' : ''}`}>
      <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="cond" style={{ flex: 1, fontSize: 19, lineHeight: 1 }}>{show.track === null ? '' : show.tracks[show.track]?.title}</span>
      <button type="button" onClick={() => show.track !== null && show.toggleTrack(show.track)} aria-label="Play or pause track" className={show.a ? 'ison' : ''} style={{ position: 'relative', width: 48, height: 48 }}>
        <Morph style={{ width: 17, height: 19, margin: '-9.5px 0 0 -8px' }} />
      </button>
      <button type="button" onClick={show.closeTrack} aria-label="Close track" style={{ width: 44, height: 48 }}>
        <svg width="15" height="15" viewBox="0 0 15 15" stroke="#a5aab0" strokeWidth="2.2" aria-hidden="true"><path d="m1 1 13 13M14 1 1 14" /></svg>
      </button>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 9, height: 2, background: '#3a3d41' }}>
        <div ref={show.refs.progress} style={{ height: '100%', background: '#ff3b41', transformOrigin: '0 0', transform: 'scaleX(0)' }} />
      </div>
    </div>
  );
}
