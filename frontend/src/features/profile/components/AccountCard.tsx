import { useState } from 'react';
import { useLogout } from '@/features/auth';
import { ExtendGoalSheet, GOAL_EXTENSION_WEEKS, ResetGoalSheet } from '@/features/dashboard';
import { ActionTile } from './ActionTile';
import { ChangePasswordSheet } from './ChangePasswordSheet';
import { SectionCard } from './SectionCard';
import styles from './AccountCard.module.css';

/** "Account": change password, extend / reset the goal, log out. */
export function AccountCard() {
  const logout = useLogout();
  const [open, setOpen] = useState<'password' | 'extend' | 'reset' | null>(null);
  const close = () => setOpen(null);

  return (
    <SectionCard title="Account" icon="settingsOutlined">
      <div className={styles.tiles}>
        <ActionTile
          icon="lockOutline"
          label="Change Password"
          onClick={() => setOpen('password')}
        />
        <hr className={styles.divider} />
        <ActionTile
          icon="flag"
          label={`Extend Goal (${GOAL_EXTENSION_WEEKS} Weeks)`}
          onClick={() => setOpen('extend')}
        />
        <ActionTile
          icon="refresh"
          label="Reset Goal"
          destructive
          onClick={() => setOpen('reset')}
        />
        <ActionTile
          icon="logout"
          label="Logout"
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
