import { useTranslation } from 'react-i18next';
import { Button } from '@/components';
import styles from './SelectionBar.module.css';

export interface SelectionBarProps {
  count: number;
  onReview: () => void;
}

/** Bottom bar of TextFoodScreen: "N item(s) selected" + Review & Confirm. */
export function SelectionBar({ count, onReview }: SelectionBarProps) {
  const { t } = useTranslation('addFood');
  return (
    <div className={styles.bar}>
      <p className={styles.count} role="status">
        {t('selection.count', { count })}
      </p>
      <Button variant="gradient" fullWidth className={styles.review} onClick={onReview}>
        {t('selection.review')}
      </Button>
    </div>
  );
}
