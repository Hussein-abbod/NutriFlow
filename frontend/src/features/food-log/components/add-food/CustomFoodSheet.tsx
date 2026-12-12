import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet, Button, Icon, showSnackbar } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { CustomFoodDto, CustomFoodRequestDto, MealType } from '@/types/api';
import { useSaveCustomFood } from '../../api/useCustomFoods';
import { toCustomFoodRequest } from '../../schemas/customFoodSchema';
import { toRecipeRequest } from '../../schemas/recipeSchema';
import { CustomFoodForm } from './CustomFoodForm';
import { CustomFoodModeToggle, type CustomFoodMode } from './CustomFoodModeToggle';
import { DeleteCustomFoodDialog } from './DeleteCustomFoodDialog';
import { RecipeForm } from './recipe/RecipeForm';
import styles from './CustomFoodSheet.module.css';

/** What the sheet shows: a new food, one of the user's foods, or nothing (closed). */
export type CustomFoodEditing = { food: CustomFoodDto | null } | null;

export interface CustomFoodSheetProps {
  editing: CustomFoodEditing;
  /** Meal of the Add Food screen (the ingredient search asks for it). */
  meal: MealType;
  onClose: () => void;
  /** A new food was created (it is picked to be logged). */
  onCreated: (food: CustomFoodDto) => void;
}

const isRecipe = (food: CustomFoodDto | null) => (food?.ingredients.length ?? 0) > 0;

/** The `customFood.*` title and subtitle of what the sheet shows. */
function heading(food: CustomFoodDto | null, mode: CustomFoodMode, picking: boolean) {
  if (picking) return { title: 'pickingTitle', subtitle: 'pickingSubtitle' } as const;
  if (mode === 'recipe') {
    return { title: food ? 'editRecipe' : 'newFood', subtitle: 'recipeSubtitle' } as const;
  }
  return { title: food ? 'editFood' : 'newFood', subtitle: 'valuesSubtitle' } as const;
}

/**
 * Create one of the user's own foods, or change or delete it. A new food is described either
 * with its own nutrition values or with ingredients from the food database (a recipe).
 */
export function CustomFoodSheet({ editing, meal, onClose, onCreated }: CustomFoodSheetProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const save = useSaveCustomFood();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [mode, setMode] = useState<CustomFoodMode>('values');
  const [picking, setPicking] = useState(false);
  // Keep the content while the sheet slides out after `editing` becomes null.
  const [shown, setShown] = useState(editing);
  if (editing && editing !== shown) {
    setShown(editing);
    setMode(isRecipe(editing.food) ? 'recipe' : 'values');
    setPicking(false);
  }
  const food = shown?.food ?? null;
  const { title, subtitle } = heading(food, mode, picking);
  const serverError = save.isError ? getErrorMessage(save.error) : null;

  const close = () => {
    save.reset();
    onClose();
  };

  const submit = (body: CustomFoodRequestDto) =>
    save.mutate(
      { foodId: food?.id ?? null, body },
      {
        onSuccess: (saved) => {
          showSnackbar(t(food ? 'customFood.updated' : 'customFood.saved', { name: saved.name }));
          if (!food) onCreated(saved);
          close();
        },
      },
    );

  return (
    <BottomSheet
      open={editing !== null}
      onClose={confirmingDelete || save.isPending ? () => undefined : close}
      label={food ? t('customFood.editNamed', { name: food.name }) : t('customFood.newFood')}
    >
      {shown && (
        <>
          <div className={styles.header}>
            <div>
              <h2 className={styles.title}>{t(`customFood.${title}`)}</h2>
              <p className={styles.subtitle}>{t(`customFood.${subtitle}`)}</p>
            </div>
            <button
              type="button"
              className={styles.close}
              aria-label={t('common:actions.close')}
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </div>

          {!food && !picking && (
            <CustomFoodModeToggle
              value={mode}
              onChange={(next) => {
                save.reset();
                setMode(next);
              }}
            />
          )}

          {/* Both forms stay mounted, so switching back keeps what was typed. */}
          {(!food || !isRecipe(food)) && (
            <div hidden={mode !== 'values'}>
              <CustomFoodForm
                key={food ? `${food.id}-${food.updated_at}` : 'new'}
                food={food}
                saving={save.isPending}
                serverError={serverError}
                onSubmit={(values) => submit(toCustomFoodRequest(values))}
              />
            </div>
          )}
          {(!food || isRecipe(food)) && (
            <div hidden={mode !== 'recipe'}>
              <RecipeForm
                key={food ? `${food.id}-${food.updated_at}` : 'new'}
                food={food}
                meal={meal}
                picking={picking}
                onPickingChange={setPicking}
                saving={save.isPending}
                serverError={serverError}
                onSubmit={(values) => submit(toRecipeRequest(values))}
              />
            </div>
          )}

          {food && !picking && (
            <Button
              variant="text"
              fullWidth
              className={styles.delete}
              leadingIcon={<Icon name="deleteOutline" size={20} />}
              disabled={save.isPending}
              onClick={() => setConfirmingDelete(true)}
            >
              {t('customFood.delete')}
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
