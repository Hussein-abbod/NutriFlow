import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLogout } from '@/features/auth';
import { ExtendGoalSheet, GOAL_EXTENSION_WEEKS, ResetGoalSheet } from '@/features/dashboard';
import { ActionTile } from './ActionTile';
import { ChangePasswordSheet } from './ChangePasswordSheet';
import { SectionCard } from './SectionCard';
import styles from './AccountCard.module.css';

/** "Account": change password, extend / reset the goal, log out. */
export function AccountCard() {
  const { t } = useTranslation('profile');
  const logout = useLogout();
  const [open, setOpen] = useState<'password' | 'extend' | 'reset' | null>(null);
  const close = () => setOpen(null);

  return (
    <SectionCard title={t('account.title')} icon="settingsOutlined">
      <div className={styles.tiles}>
        <ActionTile
          icon="lockOutline"
          label={t('account.changePassword')}
          onClick={() => setOpen('password')}
        />
        <hr className={styles.divider} />
        <ActionTile
          icon="flag"
          label={t('account.extendGoal', { count: GOAL_EXTENSION_WEEKS })}
          onClick={() => setOpen('extend')}
        />
        <ActionTile
          icon="refresh"
          label={t('account.resetGoal')}
          destructive
          onClick={() => setOpen('reset')}
        />
        <ActionTile
          icon="logout"
          label={t('account.logout')}
          destructive
          busy={logout.isPending}
          onClick={() => logout.mutate()}
        />
      </div>
      <ChangePasswordSheet open={open === 'password'} onClose={close} />
      <ExtendGoalSheet open={open === 'extend'} onClose={close} />
      <ResetGoalSheet open={open === 'reset'} onClose={close} />
    </SectionCard>
  );
}
