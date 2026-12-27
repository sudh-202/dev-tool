import { useEffect, useRef } from 'react';
import { reducedMotion } from './motion';

/** Pixels of scrolling after which the bird is gone. */
const GONE = 260;

/**
 * A small bird sitting on the top right edge of its (relative) parent, without taking any space.
 * It leans towards the mouse and flies off as you scroll. People who prefer less motion see it still.
 */
export function Bird() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let frame = 0;
    let px = 0;
    let py = 0;
    const paint = () => {
      frame = 0;
      const away = Math.min(Math.max(window.scrollY, 0) / GONE, 1);
      el.style.transform = `translate3d(${px * 4 + away * 90}px, ${py * 3 - away * 110}px, 0) rotate(${away * -14}deg)`;
      el.style.opacity = String(1 - away);
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || window.scrollY > GONE) return;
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

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute bottom-full right-3 -mb-1 w-[52px] select-none sm:right-5 sm:w-[72px]">
      <img src="/github/bird.webp" alt="" width={200} height={154} decoding="async" draggable={false} className="gp-land h-auto w-full" />
    </div>
  );
}
