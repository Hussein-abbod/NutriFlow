import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { FoodLogItemDto } from '@/types/api';
import { useUpdateFoodItem } from '../../api/useFoodLogQueries';
import { useFoodName } from '../../hooks/useFoodName';
import { itemAmount } from '../../model/foodItem';
import { namesOf } from '../../model/foodName';
import { fromLoggedItem } from '../../model/loggedItem';
import { EditFoodItemSheet } from '../confirm/EditFoodItemSheet';

export interface EditLoggedItemSheetProps {
  /** The logged food being changed; null closes the sheet. */
  item: FoodLogItemDto | null;
  onClose: () => void;
}

/** Change the amount or unit of a food already in the log (the same sheet as on Confirm). */
export function EditLoggedItemSheet({ item, onClose }: EditLoggedItemSheetProps) {
  const { t } = useTranslation('foodLog');
  const foodName = useFoodName();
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
            onSuccess: () => showSnackbar(t('meal.updated', { name: foodName(namesOf(item)) })),
            onError: (error) => showSnackbar(getErrorMessage(error), 'error'),
          },
        );
      }}
    />
  );
}
