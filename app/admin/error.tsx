'use client';

export default function Failed({ reset }: { reset: () => void }) {
  return <div className="adm"><div className="gate"><div className="gate-in"><h1>That did not load</h1><p className="muted">The site itself is fine. Try again in a moment.</p><button type="button" className="btn red full" onClick={reset}>Try again</button></div></div></div>;
}
