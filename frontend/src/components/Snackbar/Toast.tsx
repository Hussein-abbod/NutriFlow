import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../Icon/Icon';
import type { IconName } from '../Icon/icons';
import { cn } from '@/lib/utils/cn';
import type { SnackbarMessage, SnackbarTone } from './snackbarStore';
import { usePausableTimer } from './usePausableTimer';
import styles from './Snackbar.module.css';

const toneStyle: Record<SnackbarTone, { icon: IconName; className: string | undefined }> = {
  default: { icon: 'checkCircle', className: styles.success },
  info: { icon: 'infoOutline', className: styles.info },
  error: { icon: 'errorOutline', className: styles.error },
};

export interface ToastProps {
  toast: SnackbarMessage;
  leaving: boolean;
  /** Timer ran out or the user pressed Dismiss: start sliding out. */
  onHide: () => void;
}

/** One message. Hovering or focusing it pauses its countdown (and the progress bar). */
export function Toast({ toast, leaving, onHide }: ToastProps) {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const tone = toneStyle[toast.tone];

  usePausableTimer(leaving ? null : toast.id, toast.durationMs, paused, onHide);

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={cn(
        styles.toast,
        tone.className,
        leaving && styles.leaving,
        paused && styles.paused,
      )}
      // Dynamic per message: the progress bar runs for this toast's own duration.
      style={{ '--toast-duration': `${toast.durationMs}ms` } as CSSProperties}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <span className={styles.badge}>
        <Icon name={tone.icon} size={20} />
      </span>
      <p className={styles.message}>{toast.message}</p>
      <button
        type="button"
        className={styles.close}
        onClick={onHide}
        aria-label={t('actions.dismiss')}
      >
        <Icon name="close" size={18} />
      </button>
      <span className={styles.progress} aria-hidden="true" />
    </div>
  );
}
