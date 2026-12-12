import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '@/components';
import type { MealType } from '@/types/api';
import { addFoodUrl, foodLogPaths } from '../../paths';
import { AddFoodMethodOption } from './AddFoodMethodOption';
import styles from './AddFoodSheet.module.css';

export interface AddFoodSheetProps {
  /** Meal to add to; null closes the sheet. */
  meal: MealType | null;
  /** ISO day the food is logged on. */
  date: string;
  onClose: () => void;
}

/** add_food_sheet.dart `AddFoodSheet`: pick barcode, photo or name search. */
export function AddFoodSheet({ meal, date, onClose }: AddFoodSheetProps) {
  // Keep the last meal while the sheet slides out after `meal` becomes null.
  const [shownMeal, setShownMeal] = useState<MealType>(meal ?? 'breakfast');
  if (meal && meal !== shownMeal) setShownMeal(meal);

  const { t } = useTranslation(['addFood', 'common']);
  const label = t(`common:meals.${shownMeal}`);
  const target = { meal: shownMeal, date };

  return (
    <BottomSheet open={meal !== null} onClose={onClose} label={t('sheet.label', { meal: label })}>
      <div className={styles.content}>
        <h2 className={styles.title}>{t('sheet.title', { meal: label })}</h2>
        <p className={styles.subtitle}>{t('sheet.subtitle')}</p>
        <ul className={styles.options}>
          <AddFoodMethodOption
            to={addFoodUrl(foodLogPaths.barcode, target)}
            icon="qrCodeScanner"
            title={t('methods.barcode.title')}
            subtitle={t('methods.barcode.subtitle')}
            tone="primary"
            delayMs={0}
          />
          <AddFoodMethodOption
            to={addFoodUrl(foodLogPaths.photo, target)}
            icon="cameraAlt"
            title={t('methods.photo.title')}
            subtitle={t('methods.photo.subtitle')}
            tone="photo"
            delayMs={100}
          />
          <AddFoodMethodOption
            to={addFoodUrl(foodLogPaths.search, target)}
            icon="search"
            title={t('methods.search.title')}
            subtitle={t('methods.search.subtitle')}
            tone="coral"
            delayMs={200}
          />
        </ul>
      </div>
    </BottomSheet>
  );
}
