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
  const recent = useRecentFoods();

  if (recent.isPending || recent.isError) {
    return <FoodSourceStatus query={recent} loadingLabel="Loading recent foods" />;
  }
  if (recent.data.length === 0) {
    return (
      <EmptyState
        icon="history"
        title="Nothing logged yet"
        message="Foods you log show up here, so you can add them again in one tap."
      />
    );
  }
  return (
    <SearchResultsList
      label="Recent foods"
      results={recent.data}
      isSelected={picks.isSelected}
      onToggle={picks.toggle}
    />
  );
}
