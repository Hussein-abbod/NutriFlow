import type { ReactNode } from 'react';
import { Icon } from '@/components';
import styles from './AddTileButton.module.css';

export interface AddTileButtonProps {
  children: ReactNode;
  onClick: () => void;
}

/** Dashed "+" tile as wide as the food cards ("Create a food or meal", "Add ingredient"). */
export function AddTileButton({ children, onClick }: AddTileButtonProps) {
  return (
    <button type="button" className={styles.tile} onClick={onClick}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name="add" size={20} />
      </span>
      {children}
    </button>
  );
}
