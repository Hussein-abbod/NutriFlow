import { Link } from 'react-router';
import { Icon } from '@/components';
import { foodLogPaths, mealLabel } from '@/features/food-log';
import type { CoachLoggedMealDto } from '@/types/api';
import { formatCalories } from '../../utils/foodDraft';
import styles from './LoggedFoodNote.module.css';

/** What a food draft became once it was added: "Added to Breakfast · 292 kcal  View log". */
export function LoggedFoodNote({ logged }: { logged: CoachLoggedMealDto }) {
  return (
    <p className={styles.note}>
      <Icon name="checkCircle" size={18} className={styles.icon} />
      <span className={styles.text}>
        Added to {mealLabel(logged.meal_type)}
        {logged.total_calories !== null && ` · ${formatCalories(logged.total_calories)} kcal`}
      </span>
      <Link className={styles.link} to={foodLogPaths.log}>
        View log
      </Link>
    </p>
  );
}
