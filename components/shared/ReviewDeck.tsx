import { useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import type { Review } from '@/lib/content';
import { calm } from '@/lib/util';

/** A stack of quotes you can swipe or step through. */
export function useDeck(reviews: Review[]) {
  const [order, setOrder] = useState(() => reviews.map((_, i) => i));
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const busy = useRef(false);
  const grip = useRef<{ x: number; t: number; dx: number } | null>(null);

  function cycle(el: HTMLDivElement | null, dir: number) {
    const go = () => {
      if (el) el.style.transform = '';
      busy.current = false;
      flushSync(() => setOrder((o) => [...o.slice(1), o[0]]));
    };
    if (busy.current) return;
    if (!el || calm()) { go(); return; }
    busy.current = true;
    const an = el.animate([{ transform: getComputedStyle(el).transform }, { transform: `translateX(${dir * 125}%) rotate(${dir * 16}deg)` }], { duration: 260, easing: 'cubic-bezier(.3,0,.6,1)' });
    an.onfinish = go;
    an.oncancel = go;
  }

  return { reviews, order, cards, busy, grip, cycle, position: (order[0] ?? 0) + 1, next: () => cycle(cards.current[order[0]], -1) };
}

export function ReviewDeck({ deck, style }: { deck: ReturnType<typeof useDeck>; style?: CSSProperties }) {
  const { reviews, order, cards, busy, grip, cycle } = deck;
  return (
    <div className="deck" data-rise style={style}>
      {reviews.map((r, i) => {
        const z = order.indexOf(i);
        const top = z === 0;
        const up = (e: React.PointerEvent<HTMLDivElement>) => {
          const g = grip.current;
          if (!g) return;
          grip.current = null;
          const el = e.currentTarget;
          el.classList.remove('held');
          const speed = g.dx / Math.max(1, performance.now() - g.t);
          if (Math.abs(g.dx) > 90 || Math.abs(speed) > 0.45) cycle(el, g.dx > 0 ? 1 : -1);
          else el.style.transform = 'translateY(0px) scale(1)';
        };
        return (
          <div
            key={r.id}
            ref={(el) => { cards.current[i] = el; }}
            className="rv"
            style={{ zIndex: reviews.length - z, transform: `translateY(${Math.min(z, 2) * 17}px) scale(${1 - Math.min(z, 2) * 0.055})`, opacity: z > 2 ? 0 : 1 - z * 0.22, pointerEvents: top ? 'auto' : 'none' }}
            aria-hidden={!top}
            onPointerDown={(e) => {
              if (!top || busy.current || reviews.length < 2) return;
              grip.current = { x: e.clientX, t: performance.now(), dx: 0 };
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.classList.add('held');
            }}
            onPointerMove={(e) => {
              if (!grip.current) return;
              grip.current.dx = e.clientX - grip.current.x;
              e.currentTarget.style.transform = `translateX(${grip.current.dx}px) rotate(${grip.current.dx * 0.045}deg)`;
            }}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <span className="edge" style={{ background: top ? 'linear-gradient(160deg,#fff,#7d858d 22%,#2f3236 50%,#c9d0d6 78%,#6b7279)' : '#45494e' }} />
            <div className="fill" style={{ background: 'linear-gradient(160deg,rgba(52,50,54,.82),rgba(17,16,18,.9) 55%,rgba(38,14,16,.88)),#141315 url(/images/char.webp) center/700px', padding: '30px 26px 24px' }}>
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', opacity: top ? 1 : 0, transition: 'opacity .3s' }}>
                <svg width="58" height="45" viewBox="0 0 44 34" aria-hidden="true" style={{ filter: 'drop-shadow(0 0 12px rgba(255,50,30,.45))' }}><path fill="#e0141f" d="M0 34V16L10 0h8l-6 15h7v19zM24 34V16L34 0h8l-6 15h7v19z" /></svg>
                <p style={{ margin: '22px 0 0', flex: 1, font: 'italic 500 33px/1.1 var(--font-read), serif' }} className={r.quote.length > 110 ? 'long' : ''}>{r.quote}</p>
                <div><span className="cond" style={{ fontSize: 20, display: 'block' }}>{r.name}</span><span className="rd">{r.from}</span></div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
