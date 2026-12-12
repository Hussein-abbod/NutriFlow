import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchMoreFooter, type SearchMoreFooterProps } from './SearchMoreFooter';

/** Collects the observers, so a test can scroll the footer into view. */
const observers: { callback: IntersectionObserverCallback; disconnected: boolean }[] = [];

class IntersectionObserverStub {
  private readonly entry;
  constructor(callback: IntersectionObserverCallback) {
    this.entry = { callback, disconnected: false };
    observers.push(this.entry);
  }
  observe() {}
  disconnect() {
    this.entry.disconnected = true;
  }
}

function scrollToEnd() {
  const live = observers.filter((observer) => !observer.disconnected);
  act(() => {
    for (const { callback } of live) {
      callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  });
}

function renderFooter(props: Partial<SearchMoreFooterProps> = {}) {
  const fetchNextPage = vi.fn();
  render(
    <SearchMoreFooter
      hasNextPage
      isFetchingNextPage={false}
      isFetchNextPageError={false}
      fetchNextPage={fetchNextPage}
      {...props}
    />,
  );
  return fetchNextPage;
}

describe('SearchMoreFooter', () => {
  beforeEach(() => vi.stubGlobal('IntersectionObserver', IntersectionObserverStub));
  afterEach(() => {
    vi.unstubAllGlobals();
    observers.length = 0;
  });

  it('loads the next page when the user scrolls to the end of the results', () => {
    const fetchNextPage = renderFooter();
    scrollToEnd();
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('shows a spinner and waits while a page is loading', () => {
    const fetchNextPage = renderFooter({ isFetchingNextPage: true });
    scrollToEnd();
    expect(fetchNextPage).not.toHaveBeenCalled();
    expect(screen.getByRole('progressbar', { name: 'Loading more foods' })).toBeInTheDocument();
  });

  it('offers a retry instead of loading on scroll after a failed page', async () => {
    const fetchNextPage = renderFooter({ isFetchNextPageError: true });
    scrollToEnd();
    expect(fetchNextPage).not.toHaveBeenCalled();
    expect(screen.getByText('Couldn’t load more foods.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when there are no more results', () => {
    const { container } = render(
      <SearchMoreFooter
        hasNextPage={false}
        isFetchingNextPage={false}
        isFetchNextPageError={false}
        fetchNextPage={vi.fn()}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
