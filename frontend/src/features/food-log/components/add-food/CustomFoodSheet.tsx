import { useState } from 'react';
import { BottomSheet, Button, Icon, showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { CustomFoodDto } from '@/types/api';
import { useSaveCustomFood } from '../../api/useCustomFoods';
import { toCustomFoodRequest } from '../../schemas/customFoodSchema';
import { CustomFoodForm } from './CustomFoodForm';
import { DeleteCustomFoodDialog } from './DeleteCustomFoodDialog';
import styles from './CustomFoodSheet.module.css';

/** What the sheet shows: a new food, one of the user's foods, or nothing (closed). */
export type CustomFoodEditing = { food: CustomFoodDto | null } | null;

export interface CustomFoodSheetProps {
  editing: CustomFoodEditing;
  onClose: () => void;
  /** A new food was created (it is picked to be logged). */
  onCreated: (food: CustomFoodDto) => void;
}

/** Create one of the user's own foods, or change or delete it. */
export function CustomFoodSheet({ editing, onClose, onCreated }: CustomFoodSheetProps) {
  const save = useSaveCustomFood();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // Keep the content while the sheet slides out after `editing` becomes null.
  const [shown, setShown] = useState(editing);
  if (editing && editing !== shown) setShown(editing);
  const food = shown?.food ?? null;

  const close = () => {
    save.reset();
    onClose();
  };

  return (
    <BottomSheet
      open={editing !== null}
      onClose={confirmingDelete || save.isPending ? () => undefined : close}
      label={food ? `Edit ${food.name}` : 'New food'}
    >
      {shown && (
        <>
          <div className={styles.header}>
            <div>
              <h2 className={styles.title}>{food ? 'Edit food' : 'New food'}</h2>
              <p className={styles.subtitle}>Saved to My Foods, ready to log any time.</p>
            </div>
            <button type="button" className={styles.close} aria-label="Close" onClick={close}>
              <Icon name="close" />
            </button>
          </div>

          <CustomFoodForm
            key={food ? `${food.id}-${food.updated_at}` : 'new'}
            food={food}
            saving={save.isPending}
            serverError={save.isError ? getErrorMessage(save.error) : null}
            onSubmit={(values) =>
              save.mutate(
                { foodId: food?.id ?? null, body: toCustomFoodRequest(values) },
                {
                  onSuccess: (saved) => {
                    showSnackbar(
                      food ? `${saved.name} updated` : `${saved.name} saved to My Foods`,
                    );
                    if (!food) onCreated(saved);
                    close();
                  },
                },
              )
            }
          />

          {food && (
            <Button
              variant="text"
              fullWidth
              className={styles.delete}
              leadingIcon={<Icon name="deleteOutline" size={20} />}
              disabled={save.isPending}
              onClick={() => setConfirmingDelete(true)}
            >
              Delete food
            </Button>
          )}
        </>
      )}
      <DeleteCustomFoodDialog
        food={confirmingDelete ? food : null}
        onClose={() => setConfirmingDelete(false)}
        onDeleted={() => {
          setConfirmingDelete(false);
          close();
        }}
      />
    </BottomSheet>
  );
}
