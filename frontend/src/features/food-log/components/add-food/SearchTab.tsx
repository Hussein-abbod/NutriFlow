import { useTranslation } from 'react-i18next';
import { Icon, Spinner, TextField } from '@/components';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import type { MealType } from '@/types/api';
import type { FoodPicks } from '../../hooks/useFoodPicks';
import { useTextSearch } from '../../hooks/useTextSearch';
import { FOOD_LIMITS } from '../../schemas/limits';
import { ErrorBanner } from '../ErrorBanner';
import { SearchMoreFooter } from './SearchMoreFooter';
import { SearchResultsList } from './SearchResultsList';
import styles from './SearchTab.module.css';

export interface SearchTabProps {
  meal: MealType;
  sessionKey: string;
  picks: FoodPicks;
}

/** add_food_sheet.dart `TextFoodScreen`: search USDA by name or let the AI parse a meal. */
export function SearchTab({ meal, sessionKey, picks }: SearchTabProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const { form, search, searching, hasSearched, lastQuery, submitSearch, retry, clear } =
    useTextSearch(meal, sessionKey);
  const query = form.watch('query');
  const queryError = form.formState.errors.query?.message;

  return (
    <>
      <form
        className={styles.searchRow}
        role="search"
        noValidate
        onSubmit={(event) => void submitSearch(false)(event)}
      >
        <TextField
          label={t('search.field')}
          dir="auto"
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
          className={cn(styles.action, styles.search)}
          aria-label={t('common:actions.search')}
          title={t('common:actions.search')}
          disabled={searching}
        >
          <Icon name="search" />
        </button>
        <button
          type="button"
          className={cn(styles.action, styles.ai)}
          aria-label={t('search.aiParse')}
          title={t('search.aiParseHint')}
          disabled={searching}
          onClick={(event) => void submitSearch(true)(event)}
        >
          <Icon name="autoAwesome" />
        </button>
      </form>

      <div className={styles.results}>
        {searching && (
          <div className={styles.status}>
            <Spinner size={32} label={t('search.searching')} />
          </div>
        )}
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
              results={search.data}
              isSelected={picks.isSelected}
              onToggle={picks.toggle}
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
          <p className={styles.status}>{t('search.noResults', { query: lastQuery })}</p>
        )}
        {!hasSearched && <p className={styles.status}>{t('search.prompt')}</p>}
      </div>
    </>
  );
}
