import { useTranslation } from 'react-i18next';
import { Button, Icon } from '@/components';
import type { BarcodeScanErrorKind } from '@/lib/platform/barcode';
import { ManualBarcodeForm } from './ManualBarcodeForm';
import styles from './CameraUnavailable.module.css';

/** The `camera.*` texts that explain each failure. */
const MESSAGE_KEYS = {
  'permission-denied': 'permissionDenied',
  'no-camera': 'noCamera',
  unsupported: 'unsupported',
  unknown: 'unknown',
} as const satisfies Record<BarcodeScanErrorKind, string>;

export interface CameraUnavailableProps {
  kind: BarcodeScanErrorKind;
  onRetry: () => void;
  onLookUp: (barcode: string) => void;
  busy: boolean;
}

/** Shown instead of the camera: why it can't scan, a retry and manual barcode entry. */
export function CameraUnavailable({ kind, onRetry, onLookUp, busy }: CameraUnavailableProps) {
  const { t } = useTranslation('addFood');
  const messageKey = MESSAGE_KEYS[kind];
  return (
    <section className={styles.card} aria-labelledby="camera-unavailable">
      <Icon name="videocamOff" size={40} className={styles.icon} />
      <h2 id="camera-unavailable" className={styles.title}>
        {t(`camera.${messageKey}.title`)}
      </h2>
      <p className={styles.text}>{t(`camera.${messageKey}.text`)}</p>
      {kind !== 'unsupported' && (
        <Button variant="text" className={styles.retry} onClick={onRetry}>
          {t('barcode.retryCamera')}
        </Button>
      )}
      <div className={styles.form}>
        <ManualBarcodeForm onSubmit={onLookUp} busy={busy} />
      </div>
    </section>
  );
}
