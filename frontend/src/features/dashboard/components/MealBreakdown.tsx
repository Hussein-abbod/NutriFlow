import { useTranslation } from 'react-i18next';
import type { IconName } from '@/components/Icon/icons';
import type { MealSummaryDto, MealType, TodaySummaryDto } from '@/types/api';
import { MealCard } from './MealCard';
import styles from './MealBreakdown.module.css';

const MEALS: readonly { type: MealType; icon: IconName }[] = [
  { type: 'breakfast', icon: 'wbSunny' },
  { type: 'lunch', icon: 'restaurant' },
  { type: 'snack', icon: 'cookie' },
  { type: 'dinner', icon: 'nightlight' },
];

const EMPTY_MEAL: MealSummaryDto = { calories: 0, target: 0 };

/** `_MealBreakdownCards`: 2 × 2 grid of breakfast, lunch, snack, dinner. */
export function MealBreakdown({ meals }: { meals: TodaySummaryDto['meals'] }) {
  const { t } = useTranslation();
  return (
    <ul className={styles.grid}>
      {MEALS.map(({ type, icon }) => (
        <MealCard
          key={type}
          name={t(`meals.${type}`)}
          icon={icon}
          meal={meals[type] ?? EMPTY_MEAL}
        />
      ))}
    </ul>
  );
}
