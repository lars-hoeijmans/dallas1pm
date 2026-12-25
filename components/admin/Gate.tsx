'use client';

import { useState, type ReactNode } from 'react';
import { api, say } from './api';

type Field = { name: string; label: string; type?: string; auto: string; hint?: string; value?: string; fixed?: boolean };

/** The screens in front of the panel: signing in, the first account, and joining from a link. */
export default function Gate({ title, about, fields = [], action, button, extra, children }: { title: string; about?: ReactNode; fields?: Field[]; action?: string; button?: string; extra?: Record<string, string>; children?: ReactNode }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('POST', action!, { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra });
      location.href = '/admin';
    } catch (err) { setError(say(err)); setBusy(false); }
  }
  return (
    <div className="gate">
      <div className="gate-in">
        <img src="/images/crest.webp" alt="Dallas 1pm" width={260} />
        <h1>{title}</h1>
        {about && <p className="muted">{about}</p>}
        {action && (
          <form className="stack" method="post" onSubmit={send}>
            {fields.map((f) => (
              <div key={f.name} className="field">
                <label htmlFor={f.name}>{f.label}</label>
                <span className="with-eye">
                  <input id={f.name} name={f.name} type={f.type === 'password' && seen ? 'text' : f.type ?? 'text'} required autoComplete={f.auto} defaultValue={f.value} readOnly={f.fixed} autoCapitalize={f.type ? 'none' : undefined} minLength={f.auto === 'new-password' ? 10 : undefined} />
                  {f.type === 'password' && <button type="button" className="link" onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button>}
                </span>
                {f.hint && <small>{f.hint}</small>}
              </div>
            ))}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="btn red full" disabled={busy}>{busy ? 'One moment…' : button}</button>
          </form>
        )}
        {children}
      </div>
    </div>
  );
}
