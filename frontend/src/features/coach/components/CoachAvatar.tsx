import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import styles from './CoachAvatar.module.css';

export interface CoachAvatarProps {
  kind: 'coach' | 'user';
  /** `header` = the round 36px badge in the app bar, `small` = the 14px badge next to bubbles. */
  size?: 'header' | 'small';
}

/** The round primary badge (header) or tinted square with the robot (coach) or person (user) icon. Decorative. */
export function CoachAvatar({ kind, size = 'small' }: CoachAvatarProps) {
  return (
    <span className={cn(styles.avatar, styles[size])} aria-hidden="true">
      <Icon name={kind === 'coach' ? 'smartToy' : 'person'} size={size === 'header' ? 20 : 14} />
    </span>
  );
}
