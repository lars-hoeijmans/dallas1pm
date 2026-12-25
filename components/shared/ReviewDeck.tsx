import { useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { reviews } from '@/lib/content';
import { calm } from '@/lib/util';

/** A stack of quotes you can swipe or step through. */
export function useDeck() {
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

  return { order, cards, busy, grip, cycle, position: order[0] + 1, next: () => cycle(cards.current[order[0]], -1) };
}

export function ReviewDeck({ deck, style }: { deck: ReturnType<typeof useDeck>; style?: CSSProperties }) {
  const { order, cards, busy, grip, cycle } = deck;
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
            key={r.from}
            ref={(el) => { cards.current[i] = el; }}
            className="rv"
            style={{ zIndex: 3 - z, transform: `translateY(${z * 17}px) scale(${1 - z * 0.055})`, opacity: 1 - z * 0.22, pointerEvents: top ? 'auto' : 'none' }}
            aria-hidden={!top}
            onPointerDown={(e) => {
              if (!top || busy.current) return;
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
            <span className="edge" style={{ background: top ? 'linear-gradient(160deg,#c9cdd1,#4a4e53 45%,#8a8f95)' : '#45494e' }} />
            <div className="fill" style={{ background: 'linear-gradient(160deg,#1f2024,#111214)', padding: '30px 26px 24px' }}>
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', opacity: top ? 1 : 0, transition: 'opacity .3s' }}>
                <svg width="44" height="34" viewBox="0 0 44 34" aria-hidden="true"><path fill="#d3121d" d="M0 34V16L10 0h8l-6 15h7v19zM24 34V16L34 0h8l-6 15h7v19z" /></svg>
                <p style={{ margin: '22px 0 0', flex: 1, font: '600 31px/1.12 var(--font-cond), sans-serif' }}>{r.quote}</p>
                <div><span className="cond" style={{ fontSize: 20, display: 'block' }}>{r.name}</span><span style={{ color: '#a5aab0' }}>{r.from}</span></div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
