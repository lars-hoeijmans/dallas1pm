export const PlayIcon = ({ w = 14, h = 16 }) => <svg width={w} height={h} viewBox="0 0 12 14" aria-hidden="true"><path fill="#ff3b41" d="M0 0l12 7-12 7z" /></svg>;
export const ArrowIcon = () => <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="#ff4a50" strokeWidth="2.6" aria-hidden="true"><path d="M0 7h15M9.5 1.5 15.5 7l-6 5.5" /></svg>;
export const Morph = ({ style }: { style?: React.CSSProperties }) => <span className="morph" style={style}><i /><i /></span>;
/** At the bottom of the hero: there is more below. A light falls down a thin line. Gone as soon as someone scrolls. */
export const Cue = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="cue" data-cue data-in="2" onClick={onClick}>
    Scroll down
    <span className="fall" aria-hidden="true"><i /></span>
    <svg viewBox="0 0 22 12" fill="none" stroke="#fff" strokeWidth="2" aria-hidden="true"><path d="m1 1 10 10L21 1" /></svg>
  </button>
);
export const Embers = ({ count, start, step, spread, speed, delay, drift }: { count: number; start: number; step: number; spread: number; speed: [number, number]; delay: number; drift: [number, number] }) => (
  <div aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className="ember" style={{ left: `${start + ((i * step) % spread)}%`, animationDuration: `${speed[0] + ((i * 13) % speed[1])}s`, animationDelay: `${-(i * delay).toFixed(1)}s`, ['--dx' as string]: `${((i * drift[0]) % drift[1]) - drift[1] / 2}px` }} />
    ))}
  </div>
);
