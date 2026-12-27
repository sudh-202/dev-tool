import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';

const media = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
export const reducedMotion = () => media('(prefers-reduced-motion: reduce)');

/**
 * Fades an element up the first time it scrolls into view. It is only hidden when it starts below
 * the screen and an observer exists, and it is shown anyway if the observer never reports.
 */
export function useReveal<T extends HTMLElement>() {
  const cleanup = useRef<() => void>();
  return useCallback((el: T | null) => {
    cleanup.current?.();
    if (!el || reducedMotion() || typeof IntersectionObserver !== 'function') return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('gp-wait');
    const show = (animate: boolean) => {
      el.classList.remove('gp-wait');
      if (animate) el.classList.add('gp-rise');
      cleanup.current?.();
    };
    let fallback = window.setTimeout(() => show(false), 1200);
    const io = new IntersectionObserver((entries) => {
      window.clearTimeout(fallback);
      fallback = 0;
      if (entries.some((e) => e.isIntersecting)) show(true);
    });
    io.observe(el);
    cleanup.current = () => {
      window.clearTimeout(fallback);
      io.disconnect();
      cleanup.current = undefined;
    };
  }, []);
}

/** Tilts whichever `.gp-tilt` child is under the mouse. Touch and reduced motion are left alone. */
export function useTilt() {
  const frame = useRef(0);
  const last = useRef<HTMLElement | null>(null);
  const reset = () => {
    cancelAnimationFrame(frame.current);
    last.current?.style.removeProperty('--rx');
    last.current?.style.removeProperty('--ry');
    last.current = null;
  };
  useEffect(() => reset, []);
  return {
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse' || reducedMotion()) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('.gp-tilt');
      if (el !== last.current) reset();
      if (!el) return;
      last.current = el;
      const { clientX, clientY } = e;
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--rx', `${(0.5 - (clientY - r.top) / r.height) * 6}deg`);
        el.style.setProperty('--ry', `${((clientX - r.left) / r.width - 0.5) * 6}deg`);
      });
    },
    onPointerLeave: reset,
  };
}

/**
 * Sets --px and --py (-1 to 1, mouse only) and --sy (pixels scrolled) on an element, at most once
 * a frame. Nothing is set for people who prefer reduced motion.
 */
export function useParallax<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const paint = () => {
      frame = 0;
      el.style.setProperty('--px', px.toFixed(3));
      el.style.setProperty('--py', py.toFixed(3));
      el.style.setProperty('--sy', String(Math.min(window.scrollY, 420)));
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || window.scrollY > 500) return;
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
      later();
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', later, { passive: true });
    later();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', later);
    };
  }, []);
  return ref;
}
