import { useTranslation } from 'react-i18next';
import { Icon } from '@/components';
import { cn } from '@/lib/utils/cn';
import type { GoalProgressDto } from '@/types/api';
import { goalPresentation, weightProgress } from '../utils/progress';
import cardStyles from './DashboardCard.module.css';
import { GoalEndedActions } from './GoalEndedActions';
import styles from './GoalProgressCard.module.css';

/** `_GoalProgressCard`: goal, days left, start → current → target weight and progress bar. */
export function GoalProgressCard({ goal }: { goal: GoalProgressDto }) {
  const { t } = useTranslation('dashboard');
  if (!goal.has_active_goal) {
    return (
      <div className={cn(cardStyles.card, cardStyles.padded, styles.empty)}>
        <Icon name="flag" size={32} className={styles.primary} />
        <p>{t('goal.none')}</p>
      </div>
    );
  }

  const { labelKey, icon } = goalPresentation(goal.goal_type);
  const percent = Math.round(weightProgress(goal) * 100);
  return (
    <div className={cn(cardStyles.card, cardStyles.padded)}>
      <div className={styles.headerRow}>
        <h3 className={styles.goal}>
          <Icon name={icon} size={22} className={styles.primary} />
          {t(labelKey)}
        </h3>
        <span className={styles.daysLeft}>
          {t('goal.daysLeft', { count: goal.days_remaining })}
        </span>
      </div>

      <div className={styles.weights}>
        <span className={styles.edgeWeight}>
          <span className="visually-hidden">{`${t('goal.start')} `}</span>
          {t('goal.weight', { value: Math.round(goal.start_weight) })}
        </span>
        <span className={styles.currentWeight}>
          <span className="visually-hidden">{`${t('goal.current')} `}</span>
          {t('goal.weight', { value: goal.current_weight.toFixed(1) })}
        </span>
        <span className={styles.edgeWeight}>
          <span className="visually-hidden">{`${t('goal.target')} `}</span>
          {t('goal.weight', { value: Math.round(goal.target_weight) })}
        </span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={t('goal.progress')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>

      {goal.days_remaining === 0 && <GoalEndedActions />}
    </div>
  );
}
