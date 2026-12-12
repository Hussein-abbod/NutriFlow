import { useTranslation } from 'react-i18next';
import { Spinner } from '@/components';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import styles from './SearchMoreFooter.module.css';

export interface SearchMoreFooterProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  /** Loading the last page failed: show a retry button instead of loading on scroll. */
  isFetchNextPageError: boolean;
  fetchNextPage: () => unknown;
}

/**
 * Goes after the search results: loads the next page when the user scrolls down to it, shows a
 * spinner while it loads, and a retry button when it failed.
 */
export function SearchMoreFooter({
  hasNextPage,
  isFetchingNextPage,
  isFetchNextPageError,
  fetchNextPage,
}: SearchMoreFooterProps) {
  const { t } = useTranslation(['addFood', 'common']);
  const sentinelRef = useInfiniteScroll<HTMLDivElement>(
    () => void fetchNextPage(),
    hasNextPage && !isFetchingNextPage && !isFetchNextPageError,
  );

  if (!hasNextPage && !isFetchingNextPage) return null;
  return (
    <div ref={sentinelRef} className={styles.footer}>
      {isFetchingNextPage && <Spinner size={24} label={t('results.loadingMore')} />}
      {!isFetchingNextPage && isFetchNextPageError && (
        <>
          <p className={styles.message}>{t('results.loadMoreFailed')}</p>
          <button type="button" className={styles.retry} onClick={() => void fetchNextPage()}>
            {t('common:actions.retry')}
          </button>
        </>
      )}
    </div>
  );
}
