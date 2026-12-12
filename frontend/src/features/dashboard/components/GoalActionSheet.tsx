import { useTranslation } from 'react-i18next';
import { BottomSheet, Button } from '@/components';
import styles from './GoalActionSheet.module.css';

export interface GoalActionSheetProps {
  open: boolean;
  onClose: () => void;
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  loadingLabel: string;
  loading: boolean;
  destructive?: boolean;
  onConfirm: () => void;
}

/** Shared bottom-sheet confirmation layout for extending or resetting the active goal. */
export function GoalActionSheet({
  open,
  onClose,
  label,
  title,
  description,
  confirmLabel,
  loadingLabel,
  loading,
  destructive = false,
  onConfirm,
}: GoalActionSheetProps) {
  const { t } = useTranslation();
  return (
    <BottomSheet open={open} onClose={onClose} label={label}>
      <div className={styles.sheet}>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.text}>{description}</p>
        <div className={styles.actions}>
          <Button variant="text" onClick={onClose} disabled={loading}>
            {t('actions.cancel')}
          </Button>
          <Button
            variant={destructive ? 'text' : 'primary'}
            className={destructive ? styles.destructive : undefined}
            loading={loading}
            loadingLabel={loadingLabel}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
