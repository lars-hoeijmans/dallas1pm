/** Download link with the fill-and-tick feedback. */
export function DownloadButton({ href, file, withIcon }: { href: string; file: string; withIcon?: boolean }) {
  function feedback(e: React.MouseEvent<HTMLAnchorElement>) {
    const b = e.currentTarget;
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    setTimeout(() => b.classList.add('done'), 640);
    setTimeout(() => b.classList.remove('done', 'busy'), 2600);
  }
  return (
    <a className="get" href={href} download={file} onClick={feedback}>
      <span className="g0" />
      <span className="g1">
        {withIcon && <svg width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="#fff" strokeWidth="2.4" aria-hidden="true"><path d="M9 0v13M3 7.5l6 6 6-6M1 18.5h16" /></svg>}
        Download
      </span>
      <span className="g2">
        {withIcon && <svg width="20" height="16" viewBox="0 0 20 16" fill="none" stroke="#fff" strokeWidth="3" aria-hidden="true"><path d="m1.5 8 6 6L18.5 1.5" /></svg>}
        Saved
      </span>
    </a>
  );
}

/** Files that are listed but not uploaded yet. */
export const PendingFiles = ({ files }: { files: { title: string; about: string }[] }) => files.map((f) => (
  <div key={f.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, minHeight: 86, borderBottom: '1px solid rgba(200,205,210,.2)' }}>
    <div>
      <span className="cond" style={{ fontSize: 24, display: 'block', fontWeight: 700 }}>{f.title}</span>
      <span style={{ color: '#a5aab0', fontSize: 16 }}>{f.about}</span>
    </div>
    <span className="cond" style={{ color: '#a5aab0', fontSize: 17, whiteSpace: 'nowrap' }}>[Add file]</span>
  </div>
));

/** Light/dark backdrop toggle behind the full logo. */
export function PaperToggle({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <button type="button" className="press" onClick={toggle} aria-label="Preview on light or dark" aria-pressed={on} style={{ position: 'absolute', right: 8, top: 8, width: 44, height: 44, display: 'grid', placeItems: 'center' }}>
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11" fill="#0a0a0b" stroke="#8a8f95" strokeWidth="2" /><path d="M13 2a11 11 0 0 1 0 22z" fill="#f1f2f3" /></svg>
    </button>
  );
}

export const paperStyle = (on: boolean): React.CSSProperties => ({ position: 'absolute', inset: 0, background: '#f1f2f3', clipPath: `circle(${on ? 150 : 0}% at calc(100% - 30px) 30px)`, transition: 'clip-path .6s cubic-bezier(.22,.9,.24,1)' });
