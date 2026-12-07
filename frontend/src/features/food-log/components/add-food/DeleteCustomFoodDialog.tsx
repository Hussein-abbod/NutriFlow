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
  const deleteFood = useDeleteCustomFood();

  const remove = () => {
    if (!food) return;
    deleteFood.mutate(food.id, {
      onSuccess: () => {
        showSnackbar(`${food.name} deleted`);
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
      title="Delete food?"
      actions={
        <>
          <Button variant="text" onClick={onClose} disabled={deleteFood.isPending}>
            Cancel
          </Button>
          <Button
            variant="text"
            className={styles.remove}
            loading={deleteFood.isPending}
            loadingLabel="Deleting"
            onClick={remove}
          >
            Delete
          </Button>
        </>
      }
    >
      Delete {food?.name} from My Foods? Meals you already logged keep it.
    </Dialog>
  );
}
