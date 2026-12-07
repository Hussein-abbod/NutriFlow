import { Spinner } from '@/components';
import { getErrorMessage } from '@/lib/api';
import { ErrorBanner } from '../ErrorBanner';
import styles from './FoodSourceStatus.module.css';

export interface FoodSourceStatusProps {
  /** The tab's query while it is loading or failed. */
  query: { isError: boolean; error: unknown; refetch: () => unknown };
  loadingLabel: string;
}

/** Loading spinner, or the error with Retry, of the Recent and My Foods tabs. */
export function FoodSourceStatus({ query, loadingLabel }: FoodSourceStatusProps) {
  if (query.isError) {
    return (
      <ErrorBanner
        className={styles.error}
        message={getErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <div className={styles.loading}>
      <Spinner size={32} label={loadingLabel} />
    </div>
  );
}
