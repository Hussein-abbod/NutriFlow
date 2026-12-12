import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation('dashboard');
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
      label={t('goal.reset.label')}
      title={t('goal.reset.title')}
      description={t('goal.reset.description')}
      confirmLabel={t('goal.reset.confirm')}
      loadingLabel={t('goal.reset.loading')}
      loading={resetGoal.isPending}
      destructive
      onConfirm={reset}
    />
  );
}
