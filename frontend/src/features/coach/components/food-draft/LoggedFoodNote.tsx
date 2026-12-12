import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '@/components';
import { foodLogPaths } from '@/features/food-log';
import type { CoachLoggedMealDto } from '@/types/api';
import { formatCalories } from '../../utils/foodDraft';
import styles from './LoggedFoodNote.module.css';

/** What a food draft became once it was added: "Added to Breakfast · 292 kcal  View log". */
export function LoggedFoodNote({ logged }: { logged: CoachLoggedMealDto }) {
  const { t } = useTranslation(['coach', 'common']);
  const meal = t(`common:meals.${logged.meal_type}`);
  return (
    <p className={styles.note}>
      <Icon name="checkCircle" size={18} className={styles.icon} />
      <span className={styles.text}>
        {logged.total_calories === null
          ? t('logged.addedTo', { meal })
          : t('logged.addedWithCalories', {
              meal,
              calories: formatCalories(logged.total_calories),
            })}
      </span>
      <Link className={styles.link} to={foodLogPaths.log}>
        {t('logged.viewLog')}
      </Link>
    </p>
  );
}
