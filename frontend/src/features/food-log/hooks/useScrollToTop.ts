import { useCallback, useRef } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';

/** Room left above the element, so it does not touch the top edge of the screen. */
const TOP_GAP_PX = 12;

/**
 * Glides the page until the element sits at the top of the screen (an opened meal, so its foods
 * and its "Add food" button fit below it). Jumps instead with reduced motion.
 */
export function useScrollToTop<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const reducedMotion = usePrefersReducedMotion();

  const scrollToTop = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    const top = window.scrollY + element.getBoundingClientRect().top - TOP_GAP_PX;
    window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [reducedMotion]);

  return { ref, scrollToTop };
}
