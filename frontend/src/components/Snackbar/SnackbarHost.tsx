import { useEffect } from 'react';
import { SNACKBAR_EXIT_MS, useSnackbarStore } from './snackbarStore';
import { Toast } from './Toast';
import styles from './Snackbar.module.css';

/**
 * The current toast, pinned to the top: slides in from the left and back out to the left.
 * Mount once at the app root.
 */
export function SnackbarHost() {
  const current = useSnackbarStore((state) => state.current);
  const leaving = useSnackbarStore((state) => state.leaving);
  const hide = useSnackbarStore((state) => state.hide);
  const dismiss = useSnackbarStore((state) => state.dismiss);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(dismiss, SNACKBAR_EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving, dismiss]);

  return (
    <div className={styles.region} aria-live="polite">
      {current && <Toast key={current.id} toast={current} leaving={leaving} onHide={hide} />}
    </div>
  );
}
