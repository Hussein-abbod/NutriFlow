import { useTranslation } from 'react-i18next';
import { Button, Dialog, showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { FoodLogItemDto } from '@/types/api';
import { useDeleteFoodItem } from '../api/useFoodLogQueries';
import { useFoodName } from '../hooks/useFoodName';
import { namesOf } from '../model/foodName';
import styles from './RemoveItemDialog.module.css';

export interface RemoveItemDialogProps {
  item: FoodLogItemDto | null;
  onClose: () => void;
}

/** "Remove item?" AlertDialog of `_FoodItemTile`; stays open until the delete finishes. */
export function RemoveItemDialog({ item, onClose }: RemoveItemDialogProps) {
  const { t } = useTranslation(['foodLog', 'common']);
  const foodName = useFoodName();
  const deleteItem = useDeleteFoodItem();

  const remove = () => {
    if (!item) return;
    deleteItem.mutate(item.id, {
      onSuccess: onClose,
      onError: (error) => {
        onClose();
        showSnackbar(getErrorMessage(error), 'error');
      },
    });
  };

  return (
    <Dialog
      open={item !== null}
      onClose={deleteItem.isPending ? () => undefined : onClose}
      title={t('remove.title')}
      actions={
        <>
          <Button variant="text" onClick={onClose} disabled={deleteItem.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="text"
            className={styles.remove}
            loading={deleteItem.isPending}
            loadingLabel={t('remove.removing')}
            onClick={remove}
          >
            {t('common:actions.remove')}
          </Button>
        </>
      }
    >
      {t('remove.question', { name: item ? foodName(namesOf(item)) : '' })}
    </Dialog>
  );
}
