import { showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import { useResetGoal } from '../api/useGoalActions';
import { GoalActionSheet } from './GoalActionSheet';

export interface ResetGoalSheetProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Confirmation before "Reset Goal" (Flutter reset at once). On success the user is no
 * longer onboarded, so the route guard opens onboarding. Used by Dashboard and Profile.
 */
export function ResetGoalSheet({ open, onClose }: ResetGoalSheetProps) {
  const resetGoal = useResetGoal();
  const reset = () =>
    resetGoal.mutate(undefined, {
      onSuccess: onClose,
      onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
    });

  return (
    <GoalActionSheet
      open={open}
      onClose={onClose}
      label="Reset goal"
      title="Reset your goal?"
      description="You'll set up a new goal and get new daily targets. Your food log stays as it is."
      confirmLabel="Reset Goal"
      loadingLabel="Resetting goal"
      loading={resetGoal.isPending}
      destructive
      onConfirm={reset}
    />
  );
}
