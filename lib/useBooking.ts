import { useEffect, useState } from 'react';
import { usePreview, useTaken } from './ContentContext';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const STEP_TITLES = ['Pick a date', 'The venue', 'About you', 'Rock on'];
const emptyFields = { venue: '', city: '', name: '', email: '', phone: '' };

const dayOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** State of the three-step gig request. */
export function useBooking() {
  const preview = usePreview();
  const known = useTaken();
  // Days that turned out to be booked while this page was open.
  const [late, setLate] = useState<string[]>([]);
  const isTaken = (t: number) => known.includes(dayOf(t)) || late.includes(dayOf(t));
  const [step, setStep] = useState(0);
  const [month, setMonth] = useState(0);
  const [date, setDate] = useState<number | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [fields, setFields] = useState(emptyFields);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // Known only in the browser: the page itself is built ahead of time.
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => {
    const d = new Date();
    setToday(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
  }, []);

  async function send() {
    if (sending) return;
    if (!fields.name.trim() || !/^\S+@\S+\.\S+$/.test(fields.email.trim())) {
      setError('Please fill in your name and a valid email address.');
      return;
    }
    if (preview) { setStep(3); return; }
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/gig-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, kind, day: date ? dayOf(date) : '' }),
      });
      if (res.ok) setStep(3);
      else if (res.status === 409 && date) {
        setLate((l) => [...l, dayOf(date)]);
        setDate(null);
        setStep(0);
        setError('That day was just booked. Please pick another one.');
      }
      else setError(res.status === 503 ? 'Not sent: the form is not switched on yet. Please contact the band directly.' : 'Not sent. Please try again.');
    } catch {
      setError('Not sent. Check your connection and try again.');
    }
    setSending(false);
  }

  return {
    step, month, date, kind, fields, sending, error, today, send, isTaken,
    setDate: (t: number) => { setDate(t); setError(''); }, setKind,
    setField: (k: keyof typeof emptyFields, v: string) => { setFields((f) => ({ ...f, [k]: v })); setError(''); },
    next: () => setStep((s) => Math.min(2, s + 1)),
    prev: () => { setError(''); setStep((s) => Math.max(0, s - 1)); },
    prevMonth: () => setMonth((m) => Math.max(0, m - 1)),
    nextMonth: () => setMonth((m) => m + 1),
    reset() { setStep(0); setDate(null); setKind(null); setFields(emptyFields); setError(''); },
  };
}

export type Booking = ReturnType<typeof useBooking>;
