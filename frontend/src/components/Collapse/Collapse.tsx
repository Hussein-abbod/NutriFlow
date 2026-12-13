import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { cn } from '@/lib/utils/cn';
import styles from './Collapse.module.css';

/** Matches `--duration-normal`, the height transition in Collapse.module.css. */
const TRANSITION_MS = 350;

export interface CollapseProps {
  open: boolean;
  /** For the `aria-controls` of the button that opens it. */
  id?: string;
  className?: string;
  /** Called when an opening animation has finished (not for content open from the start). */
  onOpened?: () => void;
  children: ReactNode;
}

/**
 * Content that slides open and closed by animating its height. Closed content is removed once
 * the closing animation ends, so it is not focusable or read out while hidden.
 */
export function Collapse({ open, id, className, onOpened, children }: CollapseProps) {
  const reducedMotion = usePrefersReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const onOpenedRef = useRef(onOpened);
  const wasOpen = useRef(open);
  const [mounted, setMounted] = useState(open);
  // Content that was open from the start shows at full height without animating.
  const [expanded, setExpanded] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    onOpenedRef.current = onOpened;
  });

  useEffect(() => {
    const opening = open && !wasOpen.current;
    wasOpen.current = open;
    if (open) {
      // Lay out the closed state first, so the browser has a height to animate from.
      void frameRef.current?.offsetHeight;
      setExpanded(true);
      if (!opening) return;
      const timer = setTimeout(() => onOpenedRef.current?.(), reducedMotion ? 0 : TRANSITION_MS);
      return () => clearTimeout(timer);
    }
    setExpanded(false);
    const timer = setTimeout(() => setMounted(false), reducedMotion ? 0 : TRANSITION_MS);
    return () => clearTimeout(timer);
  }, [open, reducedMotion]);

  if (!mounted) return null;
  return (
    <div
      ref={frameRef}
      id={id}
      className={cn(styles.frame, expanded && styles.expanded, className)}
      aria-hidden={open ? undefined : true}
    >
      <div className={styles.content}>{children}</div>
    </div>
  );
}
