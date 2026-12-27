import { useEffect, useRef, type RefObject } from 'react';
import { Metal } from './metal';
import { Smoke } from './smoke';
import { EASE, calm, clamp } from './util';

type Options = {
  /** False until the client knows this is the layout on screen. */
  active: boolean;
  root: RefObject<HTMLDivElement | null>;
  scroller: RefObject<HTMLDivElement | null>;
  measure: () => void;
  paint: () => void;
  playing: () => boolean;
  inTheater: () => boolean;
  /** How far down the screen an element must sit before it gets a reveal animation. */
  revealFrom: number;
};

/**
 * The living part of a layout: metal and smoke renderers, the scroll loop,
 * reveal-on-scroll and the "travel to a section" move.
 */
export function useStage(options: Options) {
  const opt = useRef(options);
  opt.current = options;
  const metal = useRef<Metal | null>(null);
  const smoke = useRef<Smoke | null>(null);
  const resting = useRef(false);
  const api = useRef({
    metal,
    /** Pause the hero's ambient animation once it has scrolled away. */
    rest(on: boolean) {
      if (on === resting.current) return;
      resting.current = on;
      opt.current.root.current?.querySelector('[data-hero]')?.classList.toggle('rest', on);
    },
    isResting: () => resting.current,
    /** Dissolve the hero, 0 to 1. Pins it in place only when the effect can really be drawn. */
    burn(p: number) {
      const pin = opt.current.root.current?.querySelector('.pin');
      // The front smoke flows around the logo and the band, and holds still during a scroll. It has to leave
      // before they move, or their outlines stay behind in it. Until it was drawn once it has no opacity yet.
      const front = pin?.querySelector<HTMLElement>('.smk.front');
      if (front?.style.opacity) {
        front.style.transition = p > 0 ? 'none' : '';
        front.style.opacity = clamp(1 - p * 9).toFixed(2);
      }
      smoke.current?.air(p, opt.current.scroller.current!.scrollTop);
      const drawn = p > 0 || pin?.classList.contains('on') ? !!smoke.current?.burn(p) : false;
      if (drawn) pin?.classList.add('on');
      else { pin?.classList.remove('on'); api.current.rest(p >= 1); }
    },
    /** Short hops scroll. Longer ones go through the smoke. */
    travel(top: number, now = false) {
      const sc = opt.current.scroller.current;
      if (!sc) return;
      const to = Math.max(0, Math.min(top, sc.scrollHeight - sc.clientHeight));
      const d = to - sc.scrollTop;
      if (now || calm()) { sc.scrollTop = to; return; }
      const go = () => {
        sc.scrollTop = to;
        sc.firstElementChild?.animate([{ transform: `translateY(${d > 0 ? 90 : -90}px)` }, { transform: 'none' }], { duration: 760, easing: 'cubic-bezier(.16,.9,.2,1)' });
      };
      if (Math.abs(d) > sc.clientHeight * 1.15 && smoke.current?.wipe(d > 0 ? 1 : -1, go)) return;
      sc.scrollTo({ top: to, behavior: 'smooth' });
    },
  });

  useEffect(() => {
    const el = opt.current.root.current;
    const sc = opt.current.scroller.current;
    if (!options.active || !el || !sc) return;
    const still = calm();
    const mouse = matchMedia('(hover: hover)').matches;
    resting.current = false;
    const m = new Metal(el, sc, { hover: mouse, still, brief: false, quiet: () => !!smoke.current?.busy(), ambient: () => !still && (!resting.current || opt.current.playing()) });
    const s = new Smoke(el, sc, { still, brief: false, onBurn: (p: number) => { m.hero = clamp(1 - p * 1.5); api.current.rest(p >= 1); } });
    metal.current = m;
    smoke.current = s;

    const glow = (e: PointerEvent) => {
      m.px = e.clientX;
      m.py = e.clientY;
      m.on = e.type === 'pointerleave' || (e.pointerType !== 'mouse' && e.type !== 'pointerdown' && e.type !== 'pointermove') ? 0 : 1;
      m.kick(320);
      if (m.on && !opt.current.inTheater()) s.move(e.clientX, e.clientY);
    };
    const events = ['pointermove', 'pointerdown', 'pointerup', 'pointerleave', 'pointercancel'] as const;
    events.forEach((n) => el.addEventListener(n, glow, { passive: true }));

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; m.kick(200); opt.current.paint(); });
    };
    sc.addEventListener('scroll', onScroll, { passive: true });
    const measure = () => {
      opt.current.measure();
      // Lets each section's glowing cracks line up with the ground they are in
      el.querySelectorAll('section').forEach((s) => s.style.setProperty('--gy', `${-s.offsetTop}px`));
      onScroll();
    };
    const ro = new ResizeObserver(measure);
    ro.observe(sc);
    if (sc.firstElementChild) ro.observe(sc.firstElementChild);
    measure();

    // When the page changes (a tab, a chosen date), the metal has to look again.
    let again = 0;
    const mo = new MutationObserver(() => {
      m.kick(700);
      clearTimeout(again);
      const look = () => { if (s.busy()) again = window.setTimeout(look, 200); else { m.collect(); m.kick(300); } };
      again = window.setTimeout(look, 140);
    });
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-pressed'] });

    let io: IntersectionObserver | undefined;
    if (!still) {
      io = new IntersectionObserver((entries) => entries.forEach((x) => {
        if (!x.isIntersecting) return;
        io!.unobserve(x.target);
        if (x.boundingClientRect.top < sc.clientHeight * opt.current.revealFrom) return;
        if (x.target.hasAttribute('data-words')) {
          x.target.querySelectorAll('.ln>span').forEach((w, i) => w.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 820, delay: i * 75, easing: EASE, fill: 'backwards' }));
        } else {
          x.target.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 660, easing: EASE });
        }
      }), { root: sc, rootMargin: '0px 0px -6% 0px' });
      el.querySelectorAll('[data-rise],[data-words]').forEach((e) => io!.observe(e));
    }
    document.fonts.ready.then(() => { if (metal.current === m) measure(); });

    return () => {
      events.forEach((n) => el.removeEventListener(n, glow));
      sc.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(again);
      ro.disconnect();
      mo.disconnect();
      io?.disconnect();
      m.destroy();
      s.destroy();
      metal.current = null;
      smoke.current = null;
    };
  }, [options.active]);

  return api.current;
}
