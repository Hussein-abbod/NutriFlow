import { Icon, Spinner, TextField } from '@/components';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import type { MealType } from '@/types/api';
import { useTextSearch } from '../../hooks/useTextSearch';
import type { FoodItem } from '../../model/foodItem';
import { FOOD_LIMITS } from '../../schemas/limits';
import { ErrorBanner } from '../ErrorBanner';
import { SearchResultsList } from './SearchResultsList';
import { SelectionBar } from './SelectionBar';
import styles from './TextSearchPanel.module.css';

export interface TextSearchPanelProps {
  meal: MealType;
  /** This visit of the screen: Back from Review & Confirm returns to the same session. */
  sessionKey: string;
  onReview: (items: FoodItem[]) => void;
}

/** add_food_sheet.dart `TextFoodScreen`: search USDA by name or let the AI parse a meal. */
export function TextSearchPanel({ meal, sessionKey, onReview }: TextSearchPanelProps) {
  const { form, search, hasSearched, lastQuery, submitSearch, retry, clear, ...picks } =
    useTextSearch(meal, sessionKey);
  const query = form.watch('query');
  const queryError = form.formState.errors.query?.message;

  return (
    <div className={styles.panel}>
      <form
        className={styles.searchRow}
        role="search"
        noValidate
        onSubmit={(event) => void submitSearch(false)(event)}
      >
        <TextField
          label="Search food"
          icon="search"
          className={styles.field}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={FOOD_LIMITS.textQueryMax}
          error={queryError}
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
          className={cn(styles.action, styles.search)}
          aria-label="Search"
          title="Search"
          disabled={search.isFetching}
        >
          <Icon name="search" />
        </button>
        <button
          type="button"
          className={cn(styles.action, styles.ai)}
          aria-label="AI Parse"
          title="AI Parse: describe your whole meal"
          disabled={search.isFetching}
          onClick={(event) => void submitSearch(true)(event)}
        >
          <Icon name="autoAwesome" />
        </button>
      </form>

      <div className={styles.results}>
        {search.isFetching && (
          <div className={styles.status}>
            <Spinner size={32} label="Searching" />
          </div>
        )}
        {!search.isFetching && search.isError && (
          <ErrorBanner
            className={styles.error}
            message={getErrorMessage(search.error)}
            onRetry={retry}
          />
        )}
        {!search.isFetching && search.isSuccess && search.data.length > 0 && (
          <SearchResultsList
            results={search.data}
            isSelected={picks.isSelected}
            onToggle={picks.toggle}
          />
        )}
        {!search.isFetching && search.isSuccess && search.data.length === 0 && (
          <p className={styles.status}>
            No foods found for “{lastQuery}”. Try another name, or describe your meal and tap AI
            Parse.
          </p>
        )}
        {!hasSearched && <p className={styles.status}>Search for food above</p>}
      </div>

      {picks.selected.length > 0 && (
        <SelectionBar count={picks.selected.length} onReview={() => onReview(picks.selected)} />
      )}
    </div>
  );
}
