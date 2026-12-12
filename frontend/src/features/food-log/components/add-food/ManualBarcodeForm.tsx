import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { Button, TextField } from '@/components';
import { barcodeSchema, type BarcodeForm } from '../../schemas/foodLogSchemas';
import styles from './ManualBarcodeForm.module.css';

export interface ManualBarcodeFormProps {
  onSubmit: (barcode: string) => void;
  onCancel?: () => void;
  busy: boolean;
}

/** Fallback when the camera can't be used: type the digits under the barcode. */
export function ManualBarcodeForm({ onSubmit, onCancel, busy }: ManualBarcodeFormProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const form = useForm<BarcodeForm, unknown, z.output<typeof barcodeSchema>>({
    resolver: zodResolver(barcodeSchema),
    defaultValues: { barcode: '' },
  });

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => void form.handleSubmit(({ barcode }) => onSubmit(barcode))(event)}
    >
      <TextField
        label={t('barcode.field')}
        icon="keyboard"
        inputMode="numeric"
        dir="ltr"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={20}
        helperText={t('barcode.helper')}
        error={form.formState.errors.barcode?.message}
        {...form.register('barcode')}
      />
      <div className={styles.actions}>
        {onCancel && (
          <Button variant="outlined" onClick={onCancel} disabled={busy}>
            {t('common:actions.cancel')}
          </Button>
        )}
        <Button
          type="submit"
          variant="gradient"
          loading={busy}
          loadingLabel={t('barcode.lookingUp')}
        >
          {t('barcode.lookUp')}
        </Button>
      </div>
    </form>
  );
}
