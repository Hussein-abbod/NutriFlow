import { useTranslation } from 'react-i18next';
import { Button, Icon, Spinner, TextField } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { MealType } from '@/types/api';
import { useIngredientSearch } from '../../../hooks/useIngredientSearch';
import type { FoodItem } from '../../../model/foodItem';
import { FOOD_LIMITS } from '../../../schemas/limits';
import { ErrorBanner } from '../../ErrorBanner';
import { SearchMoreFooter } from '../SearchMoreFooter';
import { SearchResultsList } from '../SearchResultsList';
import styles from './IngredientPicker.module.css';

export interface IngredientPickerProps {
  meal: MealType;
  /** How many ingredients the recipe has. */
  count: number;
  isAdded: (item: FoodItem) => boolean;
  /** Add the food to the recipe, or take it out when it is already in. */
  onToggle: (item: FoodItem) => void;
  onDone: () => void;
}

/** Search the food database and add foods to the recipe; Done goes back to the recipe. */
export function IngredientPicker({
  meal,
  count,
  isAdded,
  onToggle,
  onDone,
}: IngredientPickerProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const { form, search, searching, hasSearched, lastQuery, submit, retry, clear } =
    useIngredientSearch(meal);
  const query = form.watch('query');

  return (
    <div className={styles.picker}>
      <form
        className={styles.searchRow}
        role="search"
        noValidate
        onSubmit={(event) => void submit(event)}
      >
        <TextField
          label={t('ingredientPicker.field')}
          dir="auto"
          icon="search"
          className={styles.field}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={FOOD_LIMITS.textQueryMax}
          error={form.formState.errors.query?.message}
          endAdornment={
            query ? (
              <button
                type="button"
                className={styles.clear}
                aria-label={t('search.clear')}
                onClick={clear}
              >
                <Icon name="close" size={20} />
              </button>
            ) : null
          }
          {...form.register('query')}
        />
        <button
          type="submit"
          className={styles.search}
          aria-label={t('common:actions.search')}
          disabled={searching}
        >
          <Icon name="search" />
        </button>
      </form>

      <div className={styles.results} aria-live="polite">
        {searching && <Spinner size={32} label={t('search.searching')} />}
        {!searching && search.isError && !search.isFetchNextPageError && (
          <ErrorBanner
            className={styles.error}
            message={getErrorMessage(search.error)}
            onRetry={retry}
          />
        )}
        {!searching && search.data && search.data.length > 0 && (
          <>
            <SearchResultsList
              label={t('ingredientPicker.results')}
              className={styles.list}
              results={search.data}
              isSelected={isAdded}
              onToggle={onToggle}
            />
            <SearchMoreFooter
              hasNextPage={search.hasNextPage}
              isFetchingNextPage={search.isFetchingNextPage}
              isFetchNextPageError={search.isFetchNextPageError}
              fetchNextPage={search.fetchNextPage}
            />
          </>
        )}
        {!searching && search.isSuccess && search.data.length === 0 && (
          <p className={styles.status}>{t('ingredientPicker.noResults', { query: lastQuery })}</p>
        )}
        {!hasSearched && <p className={styles.status}>{t('ingredientPicker.prompt')}</p>}
      </div>

      <Button type="button" variant="gradient" fullWidth className={styles.done} onClick={onDone}>
        {count === 0 ? t('ingredientPicker.backToRecipe') : t('ingredientPicker.done', { count })}
      </Button>
    </div>
  );
}
