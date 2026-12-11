import { Button, Icon, Spinner, TextField } from '@/components';
import { getErrorMessage } from '@/lib/api';
import type { MealType } from '@/types/api';
import { useIngredientSearch } from '../../../hooks/useIngredientSearch';
import type { FoodItem } from '../../../model/foodItem';
import { FOOD_LIMITS } from '../../../schemas/limits';
import { ErrorBanner } from '../../ErrorBanner';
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
  const { form, search, hasSearched, lastQuery, submit, retry, clear } = useIngredientSearch(meal);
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
          label="Search ingredient"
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
                aria-label="Clear search"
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
          aria-label="Search"
          disabled={search.isFetching}
        >
          <Icon name="search" />
        </button>
      </form>

      <div className={styles.results} aria-live="polite">
        {search.isFetching && <Spinner size={32} label="Searching" />}
        {!search.isFetching && search.isError && (
          <ErrorBanner
            className={styles.error}
            message={getErrorMessage(search.error)}
            onRetry={retry}
          />
        )}
        {!search.isFetching && search.isSuccess && search.data.length > 0 && (
          <SearchResultsList
            label="Ingredient results"
            className={styles.list}
            results={search.data}
            isSelected={isAdded}
            onToggle={onToggle}
          />
        )}
        {!search.isFetching && search.isSuccess && search.data.length === 0 && (
          <p className={styles.status}>No foods found for “{lastQuery}”. Try another name.</p>
        )}
        {!hasSearched && (
          <p className={styles.status}>
            Search for each thing that goes in, like “chicken breast” or “tomato”.
          </p>
        )}
      </div>

      <Button type="button" variant="gradient" fullWidth className={styles.done} onClick={onDone}>
        {count === 0 ? 'Back to recipe' : `Done · ${count} ingredient${count === 1 ? '' : 's'}`}
      </Button>
    </div>
  );
}
