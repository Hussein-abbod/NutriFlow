import { showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import { GOAL_EXTENSION_WEEKS, useExtendGoal } from '../api/useGoalActions';
import { GoalActionSheet } from './GoalActionSheet';

export interface ExtendGoalSheetProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Confirmation before "Extend Goal". Pushes the target date back by 2 weeks and recalculates
 * daily calorie and macro targets. Used by Dashboard and Profile.
 */
export function ExtendGoalSheet({ open, onClose }: ExtendGoalSheetProps) {
  const extendGoal = useExtendGoal();
  const extend = () =>
    extendGoal.mutate(undefined, {
      onSuccess: () => {
        showSnackbar(`Goal extended by ${GOAL_EXTENSION_WEEKS} weeks.`);
        onClose();
      },
      onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
    });

  return (
    <GoalActionSheet
      open={open}
      onClose={onClose}
      label="Extend goal"
      title={`Extend your goal by ${GOAL_EXTENSION_WEEKS} weeks?`}
      description={`Your target date moves back by ${GOAL_EXTENSION_WEEKS} weeks and your daily calorie and macro targets adjust to match the gentler pace.`}
      confirmLabel="Extend Goal"
      loadingLabel="Extending goal"
      loading={extendGoal.isPending}
      onConfirm={extend}
    />
  );
}
