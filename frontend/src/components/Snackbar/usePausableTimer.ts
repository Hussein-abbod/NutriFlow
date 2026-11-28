import { useEffect, useRef } from 'react';

/**
 * Calls `onDone` after `durationMs` of running time. While `paused` the clock stops, and it
 * resumes with the time that was left. A new `runKey` starts a fresh countdown; `null` stops it.
 */
export function usePausableTimer(
  runKey: number | null,
  durationMs: number,
  paused: boolean,
  onDone: () => void,
) {
  const remainingMs = useRef(durationMs);

  useEffect(() => {
    remainingMs.current = durationMs;
  }, [runKey, durationMs]);

  useEffect(() => {
    if (runKey === null || paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(onDone, remainingMs.current);
    return () => {
      clearTimeout(timer);
      remainingMs.current -= Date.now() - startedAt;
    };
  }, [runKey, paused, onDone]);
}
