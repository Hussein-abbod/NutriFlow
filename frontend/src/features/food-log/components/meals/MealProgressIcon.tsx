import { Icon } from '@/components';
import type { IconName } from '@/components/Icon/icons';
import styles from './MealProgressIcon.module.css';

const RADIUS = 17;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export interface MealProgressIconProps {
  icon: IconName;
  /** Share of the meal's calorie target eaten, 0–1. */
  progress: number;
  over: boolean;
}

/** The meal's icon inside a thin ring that fills with the calories eaten. */
export function MealProgressIcon({ icon, progress, over }: MealProgressIconProps) {
  const filled = Math.min(1, Math.max(0, progress)) * CIRCUMFERENCE;
  return (
    <span className={styles.badge} data-over={over || undefined} aria-hidden="true">
      <svg className={styles.ring} viewBox="0 0 40 40">
        <circle className={styles.track} cx="20" cy="20" r={RADIUS} />
        {filled > 0 && (
          <circle
            className={styles.fill}
            cx="20"
            cy="20"
            r={RADIUS}
            strokeDasharray={`${filled} ${CIRCUMFERENCE}`}
          />
        )}
      </svg>
      <Icon name={icon} size={18} className={styles.icon} />
    </span>
  );
}
