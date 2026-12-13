import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Collapse } from './Collapse';

describe('Collapse', () => {
  it('shows its content while open and removes it once closed', async () => {
    const { rerender } = render(<Collapse open={false}>Times</Collapse>);
    expect(screen.queryByText('Times')).not.toBeInTheDocument();

    rerender(<Collapse open>Times</Collapse>);
    expect(screen.getByText('Times')).toBeInTheDocument();

    rerender(<Collapse open={false}>Times</Collapse>);
    await waitFor(() => expect(screen.queryByText('Times')).not.toBeInTheDocument());
  });

  it('reports a finished opening, but not content that starts open', async () => {
    const onOpened = vi.fn();
    const { rerender } = render(
      <Collapse open onOpened={onOpened}>
        Foods
      </Collapse>,
    );
    rerender(
      <Collapse open={false} onOpened={onOpened}>
        Foods
      </Collapse>,
    );
    rerender(
      <Collapse open onOpened={onOpened}>
        Foods
      </Collapse>,
    );
    await waitFor(() => expect(onOpened).toHaveBeenCalledTimes(1));
  });
});
