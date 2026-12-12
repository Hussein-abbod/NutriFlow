import { useTranslation } from 'react-i18next';
import { BottomSheet, Icon, showSnackbar, TextField } from '@/components';
import { allergiesFormValuesFrom, COMMON_ALLERGIES, useAllergiesForm } from '@/features/onboarding';
import { getErrorMessage } from '@/lib/api';
import { useUpdateAllergies } from '../api/useProfileMutations';
import { SheetForm } from './SheetForm';
import styles from './EditAllergiesSheet.module.css';

export interface EditAllergiesSheetProps {
  open: boolean;
  allergies: readonly string[];
  onClose: () => void;
}

/** `_editAllergiesDialog`: the common allergies as filter chips, "Custom" for any other, "None". */
export function EditAllergiesSheet({ open, allergies, onClose }: EditAllergiesSheetProps) {
  const { t } = useTranslation('profile');
  return (
    <BottomSheet open={open} onClose={onClose} label={t('allergies.sheetTitle')}>
      {/* Remounted on every open, so the form starts from the saved list. */}
      {open && <AllergiesForm allergies={allergies} onDone={onClose} />}
    </BottomSheet>
  );
}

function AllergiesForm({
  allergies,
  onDone,
}: {
  allergies: readonly string[];
  onDone: () => void;
}) {
  const { t } = useTranslation(['profile', 'onboarding']);
  const updateAllergies = useUpdateAllergies();
  const { form, isNone, isCustom, isSelected, toggleAllergy, toggleCustom, toggleNone } =
    useAllergiesForm({
      ...allergiesFormValuesFrom(allergies),
      none: allergies.length === 0,
    });
  const errors = form.formState.errors;

  const save = form.handleSubmit((list) =>
    updateAllergies.mutate(list, {
      onSuccess: () => {
        showSnackbar(t('allergies.saved'));
        onDone();
      },
      onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
    }),
  );

  return (
    <SheetForm
      title={t('allergies.sheetTitle')}
      onSubmit={(event) => void save(event)}
      onCancel={onDone}
      saving={updateAllergies.isPending}
      savingLabel={t('allergies.saving')}
    >
      <p className={styles.why}>{t('allergies.why')}</p>
      <fieldset className={styles.chips}>
        <legend className="visually-hidden">{t('allergies.common')}</legend>
        {COMMON_ALLERGIES.map(({ value, labelKey }) => (
          <Chip
            key={value}
            label={t(`onboarding:${labelKey}`)}
            checked={isSelected(value)}
            onChange={() => toggleAllergy(value)}
          />
        ))}
        <Chip label={t('allergies.custom')} checked={isCustom} onChange={toggleCustom} />
        <Chip label={t('allergies.none')} checked={isNone} onChange={toggleNone} />
      </fieldset>
      {isCustom && (
        <TextField
          label={t('allergies.other')}
          helperText={t('allergies.otherHint')}
          autoComplete="off"
          error={errors.other?.message}
          {...form.register('other')}
        />
      )}
    </SheetForm>
  );
}

interface ChipProps {
  label: string;
  checked: boolean;
  onChange: () => void;
}

/** Material FilterChip: a checkbox that shows a tick when selected. */
function Chip({ label, checked, onChange }: ChipProps) {
  return (
    <label className={styles.chip} data-checked={checked || undefined}>
      <input type="checkbox" className="visually-hidden" checked={checked} onChange={onChange} />
      {checked && <Icon name="check" size={18} />}
      {label}
    </label>
  );
}
