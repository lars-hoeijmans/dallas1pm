import { useContent } from '@/lib/ContentContext';
import { MONTHS, type Booking } from '@/lib/useBooking';
import { MetalButton } from './Metal';

const inputs = {
  venue: { label: 'Venue or event', type: 'text', autoComplete: 'off' },
  city: { label: 'City', type: 'text', autoComplete: 'address-level2' },
  name: { label: 'Your name', type: 'text', autoComplete: 'name' },
  email: { label: 'Email', type: 'email', autoComplete: 'email' },
  phone: { label: 'Phone', type: 'tel', autoComplete: 'tel' },
} as const;

function Field({ booking, id }: { booking: Booking; id: keyof typeof inputs }) {
  const f = inputs[id];
  return (
    <label className="fld">
      <input type={f.type} name={id} autoComplete={f.autoComplete} placeholder=" " maxLength={200} value={booking.fields[id]} onChange={(e) => booking.setField(id, e.target.value)} />
      <span>{f.label}</span>
    </label>
  );
}

const Back = ({ booking }: { booking: Booking }) => <MetalButton variant="dark" edge="#7d8288" fill="#131416" onClick={booking.prev}>Back</MetalButton>;

const Chevron = ({ d }: { d: string }) => <svg width="11" height="18" viewBox="0 0 11 18" fill="none" stroke="#fff" strokeWidth="2.6" aria-hidden="true"><path d={d} /></svg>;

function Calendar({ booking }: { booking: Booking }) {
  const { today, month, date } = booking;
  const first = today && new Date(today.getFullYear(), today.getMonth() + month, 1);
  const count = first ? new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() : 0;
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44 }}>
        <button type="button" onClick={booking.prevMonth} aria-label="Previous month" className="press" style={{ width: 44, height: 44 }}><Chevron d="M9 1.5 1.8 9 9 16.5" /></button>
        <span className="cond" style={{ fontSize: 20 }}>{first ? `${MONTHS[first.getMonth()]} ${first.getFullYear()}` : ''}</span>
        <button type="button" onClick={booking.nextMonth} aria-label="Next month" className="press" style={{ width: 44, height: 44 }}><Chevron d="M2 1.5 9.2 9 2 16.5" /></button>
      </div>
      <div className="cal" style={{ color: '#a5aab0', fontSize: 14 }}>{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <span key={d}>{d}</span>)}</div>
      <div className="cal" style={{ alignContent: 'start' }}>
        {first && Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => <span key={`blank${i}`} />)}
        {first && Array.from({ length: count }, (_, i) => {
          const d = new Date(first.getFullYear(), first.getMonth(), i + 1);
          const booked = d >= today! && booking.isTaken(d.getTime());
          return (
            <button key={d.getTime()} type="button" className={booked ? 'booked' : undefined} title={booked ? 'Already booked' : undefined} disabled={d < today! || booked} aria-pressed={date === d.getTime()} aria-label={`${i + 1} ${MONTHS[d.getMonth()]} ${d.getFullYear()}${booked ? ', already booked' : ''}`} onClick={() => booking.setDate(d.getTime())}>{i + 1}</button>
          );
        })}
      </div>
    </>
  );
}

export default function BookingSteps({ booking, doneLabel, onDone }: { booking: Booking; doneLabel: string; onDone: () => void }) {
  const { step, date, kind, sending, error } = booking;
  const { kinds } = useContent().contact;
  const place = (i: number): React.CSSProperties => ({ transform: `translateX(${(i - step) * 100}%)`, visibility: i === step ? 'visible' : 'hidden', opacity: i === step ? 1 : 0 });
  const picked = date ? new Date(date) : null;
  const pair = { display: 'grid', gridTemplateColumns: '104px 1fr', gap: 10 } as const;
  return (
    <div className="steps">
      <div className="step" style={place(0)}>
        <Calendar booking={booking} />
        {step === 0 && error && <p className="formerr" role="alert">{error}</p>}
        <span style={{ flex: 1 }} />
        <MetalButton variant={picked ? 'red' : 'dark'} edge={picked ? undefined : '#7d8288'} onClick={booking.next} style={{ width: '100%', flex: 'none' }}>
          {picked ? `Continue with ${picked.getDate()} ${MONTHS[picked.getMonth()]}` : 'Continue without a date'}
        </MetalButton>
      </div>
      <div className="step" style={place(1)}>
        <div style={{ display: 'grid', gap: 14, paddingTop: 8 }}><Field booking={booking} id="venue" /><Field booking={booking} id="city" /></div>
        {kinds.length > 0 && <div role="group" aria-label="Kind of event" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '20px 0' }}>
          {kinds.map((k) => <button key={k} type="button" className="chip press" aria-pressed={kind === k} onClick={() => booking.setKind(k)}>{k}</button>)}
        </div>}
        <span style={{ flex: 1 }} />
        <div style={pair}><Back booking={booking} /><MetalButton variant="red" onClick={booking.next}>Continue</MetalButton></div>
      </div>
      <div className="step" style={place(2)}>
        <div style={{ display: 'grid', gap: 14, paddingTop: 8 }}><Field booking={booking} id="name" /><Field booking={booking} id="email" /><Field booking={booking} id="phone" /></div>
        {step === 2 && error && <p className="formerr" role="alert">{error}</p>}
        <span style={{ flex: 1, minHeight: 20 }} />
        <div style={pair}><Back booking={booking} /><MetalButton variant="red" onClick={booking.send} disabled={sending}>{sending ? 'Sending…' : 'Send request'}</MetalButton></div>
      </div>
      <div className="step" style={place(3)}>
        {step === 3 && (
          <div role="status" style={{ margin: 'auto', textAlign: 'center', paddingBottom: 20 }}>
            <svg width="110" height="110" viewBox="0 0 64 64" fill="none" stroke="#ff3b41" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path className="draw" pathLength="1" d="M15 40V10.5a4.5 4.5 0 0 1 9 0V30v-5a4 4 0 0 1 8.5 0 4 4 0 0 1 8.5 0v5l3-18a4.5 4.5 0 0 1 9 1.5L50 42c-.5 5-2.5 8-5 11v7H22v-6.5C17 49 15 45 15 40zM24 30v7a4.2 4.2 0 0 0 8.5 0v-6M32.5 37a4.2 4.2 0 0 0 8.5 0v-7" /></svg>
            <span className="cond" style={{ display: 'block', fontSize: 26, fontWeight: 700, marginTop: 18 }}>Request received</span>
            <span style={{ color: '#c9cdd1' }}>We will reply by email.</span>
          </div>
        )}
        <MetalButton variant="dark" edge="" fill="#131416" onClick={onDone} style={{ width: '100%', flex: 'none' }}>{doneLabel}</MetalButton>
      </div>
    </div>
  );
}

export const Ticks = ({ step, gap, top }: { step: number; gap: number; top: number }) => (
  <div aria-hidden="true" style={{ display: 'flex', gap, marginTop: top }}>
    <span className="tick on" />
    <span className={`tick ${step > 0 ? 'on' : ''}`} />
    <span className={`tick ${step > 1 ? 'on' : ''}`} />
  </div>
);
