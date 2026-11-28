import { useMemo } from 'react';
import { showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { FoodLogItemDto } from '@/types/api';
import { useUpdateFoodItem } from '../../api/useFoodLogQueries';
import { itemAmount } from '../../model/foodItem';
import { fromLoggedItem } from '../../model/loggedItem';
import { EditFoodItemSheet } from '../confirm/EditFoodItemSheet';

export interface EditLoggedItemSheetProps {
  /** The logged food being changed; null closes the sheet. */
  item: FoodLogItemDto | null;
  onClose: () => void;
}

/** Change the amount or unit of a food already in the log (the same sheet as on Confirm). */
export function EditLoggedItemSheet({ item, onClose }: EditLoggedItemSheetProps) {
  const updateItem = useUpdateFoodItem();
  const editable = useMemo(() => (item ? fromLoggedItem(item) : null), [item]);

  return (
    <EditFoodItemSheet
      item={editable}
      onClose={onClose}
      onSave={(updated) => {
        if (!item) return;
        updateItem.mutate(
          { itemId: item.id, amount: itemAmount(updated) },
          {
            onSuccess: () => showSnackbar(`${item.food_name} updated`),
            onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
          },
        );
      }}
    />
  );
}
