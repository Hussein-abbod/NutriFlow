import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components';
import type { CaptureStage } from '../../hooks/useImageCapture';
import styles from './AnalyzingOverlay.module.css';

const STEPS = {
  preparing: { step: 1, labelKey: 'photo.preparing' },
  analyzing: { step: 2, labelKey: 'photo.analyzing' },
} as const satisfies Record<Exclude<CaptureStage, 'idle'>, { step: number; labelKey: string }>;

/** `_ScannerOverlay` sweep + dark scrim, spinner and the current upload step. */
export function AnalyzingOverlay({ stage }: { stage: Exclude<CaptureStage, 'idle'> }) {
  const { t } = useTranslation('addFood');
  const { step, labelKey } = STEPS[stage];
  const label = t(labelKey);
  return (
    <div className={styles.overlay}>
      <div className={styles.sweep} aria-hidden="true" />
      <div className={styles.scrim} role="status">
        <Spinner color="var(--color-white)" label={label} />
        <p className={styles.label}>{label}</p>
        <p className={styles.step}>{t('photo.step', { step, total: 2 })}</p>
      </div>
    </div>
  );
}
