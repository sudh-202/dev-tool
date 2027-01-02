import { useCallback, useEffect, useRef, useSyncExternalStore, type FocusEvent, type PointerEvent, type RefObject } from 'react';
import { reducedMotion } from '@/components/github/motion';
import { restBefore } from '@/lib/models3d';
import type { LiveStage } from './live3d';

/** People who asked for less motion or less data get pictures only. */
export const picturesOnly = () => reducedMotion() || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

export const useMedia = (query: string): boolean => {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = matchMedia(query);
      media.addEventListener('change', changed);
      return () => media.removeEventListener('change', changed);
    },
    [query]
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
};

/** Calls back once the page has loaded and has nothing else to do. Returns how to call it off. */
export const whenIdle = (then: () => void): (() => void) => {
  let timer = 0;
  let idle = 0;
  const wait = () => {
    if ('requestIdleCallback' in window) idle = window.requestIdleCallback(then, { timeout: 4000 });
    else timer = setTimeout(then, 1500) as unknown as number;
  };
  if (document.readyState === 'complete') wait();
  else window.addEventListener('load', wait, { once: true });
  return () => {
    window.removeEventListener('load', wait);
    clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
};

/**
 * One live model for a whole list of cards: resting on a card with the mouse, or reaching it with the keyboard, puts the
 * shared canvas there. Cards are marked with data-card (the id) and data-bytes, and hold an empty element with data-live-host.
 * The state is written to the card as data-live, "loading" or "live", and --m3-part; React never draws the list again for it.
 */
export function useLiveCards(list: RefObject<HTMLElement | null>, off: boolean) {
  const control = useRef<{ enter: (card: HTMLElement | null, by: 'pointer' | 'focus') => void; leave: (by?: 'pointer' | 'focus') => void } | null>(null);
  const isOff = useRef(off);

  useEffect(() => {
    let making: Promise<LiveStage | null> | null = null;
    let stage: LiveStage | null = null;
    let card: HTMLElement | null = null;
    let reason: 'pointer' | 'focus' = 'pointer';
    let timer = 0;
    let call: AbortController | null = null;
    let gone = false;

    const leave = (by?: 'pointer' | 'focus') => {
      if (by && by !== reason) return;
      window.clearTimeout(timer);
      call?.abort();
      call = null;
      stage?.hide();
      card?.removeAttribute('data-live');
      card = null;
    };

    const getStage = () => {
      making ??= import('./live3d').then(({ createLiveStage }) => {
        if (gone) return null;
        stage = createLiveStage(4, () => {
          // The graphics chip let go of this canvas. The next card gets a new one.
          leave();
          stage?.dispose();
          stage = null;
          making = null;
        });
        return stage;
      });
      // A failed download of the code may work the next time.
      making.catch(() => {
        making = null;
      });
      return making;
    };

    const start = async (on: HTMLElement) => {
      const host = on.querySelector<HTMLElement>('[data-live-host]');
      const id = on.dataset.card;
      // Taken off the page while the mouse was resting on it.
      if (!host || !id || !on.isConnected) return leave();
      const mine = new AbortController();
      call = mine;
      on.style.setProperty('--m3-part', '0');
      on.dataset.live = 'loading';
      try {
        const made = await getStage();
        if (mine.signal.aborted) return;
        if (!made) throw new Error('No WebGL');
        await made.show(host, { id, bytes: Number(on.dataset.bytes) }, {
          signal: mine.signal,
          onProgress: (part) => {
            if (!mine.signal.aborted) on.style.setProperty('--m3-part', part.toFixed(3));
          },
        });
        if (!mine.signal.aborted) on.dataset.live = 'live';
      } catch {
        // The picture stays. A card that was left has been put right already.
        if (!mine.signal.aborted) on.removeAttribute('data-live');
      }
    };

    control.current = {
      leave,
      enter(next, by) {
        if (next === card) return;
        if (!next) return leave(by);
        leave();
        if (isOff.current || picturesOnly() || !matchMedia('(hover: hover)').matches) return;
        card = next;
        reason = by;
        timer = window.setTimeout(() => void start(next), restBefore(Number(next.dataset.bytes)));
      },
    };
    return () => {
      leave();
      gone = true;
      control.current = null;
      stage?.dispose();
      stage = null;
    };
  }, []);

  useEffect(() => {
    isOff.current = off;
    if (off) control.current?.leave();
  }, [off]);

  // A card that is taken off the page gives no sign of it: look after every change of the list.
  useEffect(() => {
    const live = list.current;
    if (!live) return;
    const watch = new MutationObserver((changes) => {
      for (const { removedNodes } of changes) {
        for (const node of removedNodes) if (node instanceof HTMLElement && (node.matches('[data-live]') || node.querySelector('[data-live]'))) control.current?.leave();
      }
    });
    watch.observe(live, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [list]);

  const cardAt = (target: EventTarget) => (target as Element).closest<HTMLElement>('[data-card]');
  return {
    onPointerOver: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') control.current?.enter(cardAt(e.target), 'pointer');
    },
    onPointerLeave: () => control.current?.leave('pointer'),
    onFocus: (e: FocusEvent<HTMLElement>) => {
      if ((e.target as Element).matches(':focus-visible')) control.current?.enter(cardAt(e.target), 'focus');
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!e.relatedTarget || cardAt(e.relatedTarget) !== cardAt(e.target)) control.current?.leave('focus');
    },
  };
}
