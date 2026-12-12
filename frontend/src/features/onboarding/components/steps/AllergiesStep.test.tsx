import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useLanguageStore } from '@/lib/i18n';
import { renderStep } from '@/test/renderStep';
import { STEP, stepFormId } from '../../constants';
import { AllergiesStep } from './AllergiesStep';

function setup() {
  const onSubmit = vi.fn();
  renderStep(
    <AllergiesStep
      defaultValues={{ selected: [], none: false, other: '' }}
      onDraftChange={vi.fn()}
      onSubmit={onSubmit}
    />,
    stepFormId(STEP.allergies),
  );
  return { onSubmit, user: userEvent.setup() };
}

describe('AllergiesStep', () => {
  it('submits an empty list when nothing is picked (allergies are optional)', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith([], expect.anything()));
  });

  it('combines chips and the free-text field', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Peanuts' }));
    await user.click(screen.getByRole('checkbox', { name: 'Fish' }));
    await user.click(screen.getByRole('checkbox', { name: 'Fish' }));
    await user.click(screen.getByRole('checkbox', { name: 'Custom' }));
    expect(screen.getByLabelText('Your other allergies')).toHaveFocus();
    await user.keyboard('Kiwi, Mango');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(['Peanuts', 'Kiwi', 'Mango'], expect.anything()),
    );
  });

  it('"None" clears the chips and the custom field', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Eggs' }));
    await user.click(screen.getByRole('checkbox', { name: 'Custom' }));
    await user.keyboard('Kiwi');
    await user.click(screen.getByRole('checkbox', { name: 'None' }));

    expect(screen.getByRole('checkbox', { name: 'Eggs' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Custom' })).not.toBeChecked();
    expect(screen.queryByLabelText('Your other allergies')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith([], expect.anything()));
  });

  it('picking an allergy while "None" is on turns "None" off', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'None' }));
    await user.click(screen.getByRole('checkbox', { name: 'Eggs' }));

    expect(screen.getByRole('checkbox', { name: 'None' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Eggs' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(['Eggs'], expect.anything()));
  });

  it('shows Arabic chips but stores the English allergy names', async () => {
    useLanguageStore.getState().setLanguage('ar');
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'الفول السوداني' }));
    await user.click(screen.getByRole('checkbox', { name: 'الحليب/الألبان' }));
    await user.click(screen.getByRole('checkbox', { name: 'مخصص' }));
    await user.type(screen.getByLabelText('اكتب الحساسية التي لديك'), 'كيوي');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(['Peanuts', 'Milk/Dairy', 'كيوي'], expect.anything()),
    );
  });

  it('shows an inline error for an overlong allergy', async () => {
    const { onSubmit, user } = setup();
    await user.click(screen.getByRole('checkbox', { name: 'Custom' }));
    await user.paste('x'.repeat(101));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('Each allergy can be at most 100 characters'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
