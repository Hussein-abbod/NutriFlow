import { useEffect, useRef } from 'react';

/** Start loading a little before the end comes into view, so scrolling rarely has to wait. */
const PRELOAD_MARGIN = '240px';

/**
 * Calls `onReachEnd` when the returned element (put it after the last item of a list) scrolls
 * into view. Nothing happens while `enabled` is false: no next page, or one is loading.
 */
export function useInfiniteScroll<T extends HTMLElement>(onReachEnd: () => void, enabled: boolean) {
  const sentinelRef = useRef<T>(null);
  const onReachEndRef = useRef(onReachEnd);

  useEffect(() => {
    onReachEndRef.current = onReachEnd;
  });

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!enabled || !sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReachEndRef.current();
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled]);

  return sentinelRef;
}
