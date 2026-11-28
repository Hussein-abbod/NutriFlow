import { useState } from 'react';
import { Button, Icon } from '@/components';
import { GOAL_EXTENSION_WEEKS } from '../api/useGoalActions';
import { ExtendGoalSheet } from './ExtendGoalSheet';
import { ResetGoalSheet } from './ResetGoalSheet';
import styles from './GoalEndedActions.module.css';

/**
 * Shown when the goal period is over (0 days left). Offers the profile tab's goal actions:
 * extend by 2 weeks, or reset the goal and run onboarding again — both after confirmation.
 */
export function GoalEndedActions() {
  const [openSheet, setOpenSheet] = useState<'extend' | 'reset' | null>(null);
  const close = () => setOpenSheet(null);

  return (
    <div className={styles.ended}>
      <p className={styles.message}>Your goal period has ended. What&apos;s next?</p>
      <div className={styles.actions}>
        <Button
          variant="outlined"
          leadingIcon={<Icon name="flag" size={18} />}
          onClick={() => setOpenSheet('extend')}
        >
          Extend {GOAL_EXTENSION_WEEKS} weeks
        </Button>
        <Button variant="text" className={styles.reset} onClick={() => setOpenSheet('reset')}>
          Reset Goal
        </Button>
      </div>
      <ExtendGoalSheet open={openSheet === 'extend'} onClose={close} />
      <ResetGoalSheet open={openSheet === 'reset'} onClose={close} />
    </div>
  );
}
