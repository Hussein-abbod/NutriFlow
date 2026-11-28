import { useTweenedValue } from './useTweenedValue';

/**
 * Animated integer that counts from its previous value to `target`
 * (Flutter `TweenAnimationBuilder<int>` with `IntTween(begin: 0, end: target)`).
 */
export function useCountUp(target: number, durationMs: number): number {
  const end = Number.isFinite(target) ? Math.round(target) : 0;
  return Math.round(useTweenedValue(end, durationMs));
}
