import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components';
import { useRecentFoods } from '../../api/useFoodLogQueries';
import type { FoodPicks } from '../../hooks/useFoodPicks';
import { FoodSourceStatus } from './FoodSourceStatus';
import { SearchResultsList } from './SearchResultsList';

export interface RecentFoodsTabProps {
  picks: FoodPicks;
}

/** Foods the user logged before, newest first, each in the amount it was last logged in. */
export function RecentFoodsTab({ picks }: RecentFoodsTabProps) {
  const { t } = useTranslation('addFood');
  const recent = useRecentFoods();

  if (recent.isPending || recent.isError) {
    return <FoodSourceStatus query={recent} loadingLabel={t('recent.loading')} />;
  }
  if (recent.data.length === 0) {
    return (
      <EmptyState
        icon="history"
        title={t('recent.emptyTitle')}
        message={t('recent.emptyMessage')}
      />
    );
  }
  return (
    <SearchResultsList
      label={t('recent.label')}
      results={recent.data}
      isSelected={picks.isSelected}
      onToggle={picks.toggle}
    />
  );
}
