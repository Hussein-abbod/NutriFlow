import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation('dashboard');
  const extendGoal = useExtendGoal();
  const weeks = t('goal.weeks', { count: GOAL_EXTENSION_WEEKS });
  const extend = () =>
    extendGoal.mutate(undefined, {
      onSuccess: () => {
        showSnackbar(t('goal.extend.done', { weeks }));
        onClose();
      },
      onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
    });

  return (
    <GoalActionSheet
      open={open}
      onClose={onClose}
      label={t('goal.extend.label')}
      title={t('goal.extend.title', { weeks })}
      description={t('goal.extend.description', { weeks })}
      confirmLabel={t('goal.extend.confirm')}
      loadingLabel={t('goal.extend.loading')}
      loading={extendGoal.isPending}
      onConfirm={extend}
    />
  );
}
