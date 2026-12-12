import { useTranslation } from 'react-i18next';
import { Button, Dialog, showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { CustomFoodDto } from '@/types/api';
import { useDeleteCustomFood } from '../../api/useCustomFoods';
import styles from '../RemoveItemDialog.module.css';

export interface DeleteCustomFoodDialogProps {
  /** The food to delete; null closes the dialog. */
  food: CustomFoodDto | null;
  onClose: () => void;
  onDeleted: () => void;
}

/** "Delete food?": removes it from My Foods; meals already logged with it stay as they are. */
export function DeleteCustomFoodDialog({ food, onClose, onDeleted }: DeleteCustomFoodDialogProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const deleteFood = useDeleteCustomFood();

  const remove = () => {
    if (!food) return;
    deleteFood.mutate(food.id, {
      onSuccess: () => {
        showSnackbar(t('deleteFood.deleted', { name: food.name }));
        onDeleted();
      },
      onError: (error) => {
        onClose();
        showSnackbar(getErrorMessage(error), 'error');
      },
    });
  };

  return (
    <Dialog
      open={food !== null}
      onClose={deleteFood.isPending ? () => undefined : onClose}
      title={t('deleteFood.title')}
      actions={
        <>
          <Button variant="text" onClick={onClose} disabled={deleteFood.isPending}>
            {t('common:actions.cancel')}
          </Button>
          <Button
            variant="text"
            className={styles.remove}
            loading={deleteFood.isPending}
            loadingLabel={t('deleteFood.deleting')}
            onClick={remove}
          >
            {t('common:actions.delete')}
          </Button>
        </>
      }
    >
      {t('deleteFood.message', { name: food?.name ?? '' })}
    </Dialog>
  );
}
