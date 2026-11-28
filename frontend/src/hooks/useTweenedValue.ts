import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** Curves.easeOutCubic */
const easeOutCubic = (progress: number) => 1 - (1 - progress) ** 3;

/**
 * A number that glides (ease-out) from its previous value to `target`, starting from
 * `initial` on mount. Jumps straight to the target when the user prefers reduced motion.
 */
export function useTweenedValue(target: number, durationMs: number, initial = 0): number {
  const reducedMotion = usePrefersReducedMotion();
  const end = Number.isFinite(target) ? target : 0;
  const [value, setValue] = useState(reducedMotion ? end : initial);
  const valueRef = useRef(value);
  valueRef.current = value;

  useEffect(() => {
    const start = valueRef.current;
    if (reducedMotion || durationMs <= 0 || start === end) {
      setValue(end);
      return;
    }
    let frame = 0;
    let startedAt: number | null = null;
    const tick = (now: number) => {
      startedAt ??= now;
      const progress = Math.min(1, (now - startedAt) / durationMs);
      setValue(start + (end - start) * easeOutCubic(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [end, durationMs, reducedMotion]);

  return value;
}
