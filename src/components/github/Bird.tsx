import { useEffect, useRef } from 'react';
import { reducedMotion } from './motion';

/**
 * A small bird perched on the top right edge of its (relative) parent, without overlapping the header.
 * It leans toward the mouse and gently hops on hover. People who prefer less motion see it still.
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
      el.style.transform = `translate3d(${px * 5}px, ${py * 3}px, 0) rotate(${px * 6}deg)`;
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
      later();
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    later();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute bottom-full right-5 -mb-1.5 w-[56px] select-none sm:right-7 sm:w-[68px]">
      <img src="/github/bird.webp" alt="" width={200} height={154} decoding="async" draggable={false} className="gp-land h-auto w-full transition-transform duration-200" />
    </div>
  );
}
