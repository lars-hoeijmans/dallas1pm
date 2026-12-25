import type { CSSProperties, ReactNode } from 'react';

export function Segmented({ labels, value, onChange, style }: { labels: string[]; value: number; onChange: (i: number) => void; style?: CSSProperties }) {
  return (
    <div className="seg" data-rise style={{ gridTemplateColumns: `repeat(${labels.length},minmax(0,1fr))`, ...style }}>
      <i style={{ width: `calc((100% - 8px) / ${labels.length})`, transform: `translateX(${value * 100}%)` }} />
      {labels.map((label, i) => <button key={label} type="button" aria-pressed={value === i} onClick={() => onChange(i)}>{label}</button>)}
    </div>
  );
}

export function Panes({ value, children, style }: { value: number; children: { className?: string; node: ReactNode }[]; style?: CSSProperties }) {
  return (
    <div className="panes" data-rise style={style}>
      {children.map((pane, i) => <div key={i} className={`${value === i ? 'on' : ''} ${pane.className ?? ''}`}>{pane.node}</div>)}
    </div>
  );
}
