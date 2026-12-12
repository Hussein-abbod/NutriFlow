import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { COMMON_ALLERGIES } from '@/features/onboarding';
import { EditAllergiesSheet } from './EditAllergiesSheet';
import { SectionCard } from './SectionCard';
import styles from './AllergiesCard.module.css';

/** "Food Allergies": coral chips (or "No allergies listed") with an edit button. */
export function AllergiesCard({ allergies }: { allergies: readonly string[] }) {
  const { t } = useTranslation(['profile', 'onboarding']);
  // A common allergy is shown in the user's language; one they typed, as written.
  const labelOf = (allergy: string) => {
    const common = COMMON_ALLERGIES.find(({ value }) => value === allergy);
    return common ? t(`onboarding:${common.labelKey}`) : allergy;
  };
  const [editing, setEditing] = useState(false);
  return (
    <SectionCard
      title={t('allergies.title')}
      icon="healthAndSafetyOutlined"
      action={
        <button
          type="button"
          className={styles.edit}
          aria-label={t('allergies.edit')}
          onClick={() => setEditing(true)}
        >
          <Icon name="edit" size={18} />
        </button>
      }
    >
      {allergies.length === 0 ? (
        <p className={styles.empty}>{t('allergies.empty')}</p>
      ) : (
        <ul className={styles.chips}>
          {allergies.map((allergy) => (
            <li key={allergy} className={styles.chip}>
              {labelOf(allergy)}
            </li>
          ))}
        </ul>
      )}
      <EditAllergiesSheet open={editing} allergies={allergies} onClose={() => setEditing(false)} />
    </SectionCard>
  );
}
