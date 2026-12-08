import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { CatalogCard } from '../../lib/catalog/types';
import { AccountDashboard } from '../../components/account-dashboard';

vi.mock('../../lib/account/actions', () => ({
  saveCategorySpendAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

function dashboardCard(): CatalogCard {
  return {
    cardId: 1,
    slug: 'everyday-card',
    issuer: 'Test Bank',
    cardName: 'Everyday Card',
    network: 'visa',
    pointValueCents: null,
    annualFee: 0,
    annualFeeWaivedFirstYear: false,
    oneTimeFee: null,
    monthlyFee: null,
    foreignTransactionFeePercent: null,
    isSecured: false,
    securityDepositMin: null,
    introOffer: null,
    applyUrl: null,
    imageUrl: null,
    description: null,
    rewardType: 'cashback',
    creditLevelRequired: 'good',
    isVerified: true,
    rewardCategories: [
      {
        categorySlug: 'groceries',
        categoryLabel: 'Groceries',
        rewardRate: 3,
        spendCap: null,
        capPeriod: null,
        rateAfterCap: null,
      },
    ],
    benefits: [],
    filterSlugs: [],
  };
}

describe('AccountDashboard', () => {
  afterEach(cleanup);
  afterEach(() => window.localStorage.clear());

  it('shows every category so users can add spending beyond survey results', () => {
    render(
      <AccountDashboard
        availableCards={[dashboardCard()]}
        initialRoster={[dashboardCard()]}
        initialSpend={[
          {
            categorySlug: 'groceries',
            categoryName: 'Groceries',
            monthlyAmount: 400,
          },
          {
            categorySlug: 'dining',
            categoryName: 'Dining',
            monthlyAmount: 0,
          },
        ]}
      />,
    );

    expect(screen.getByText('Groceries')).toBeVisible();
    expect(screen.getByText('Dining')).toBeVisible();
    const editCategoriesButton = screen.getByRole('button', {
      name: 'Edit categories',
    });
    expect(editCategoriesButton).toHaveTextContent('Edit categories');
    expect(
      editCategoriesButton.querySelector('.visually-hidden'),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Edit' })).toHaveLength(0);
    expect(screen.getByText('3% cashback')).toBeVisible();
  });

  it('opens one category editor with selectable categories and earning details toggle', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    render(
      <AccountDashboard
        availableCards={[dashboardCard()]}
        initialRoster={[dashboardCard()]}
        initialSpend={[
          {
            categorySlug: 'groceries',
            categoryName: 'Groceries',
            monthlyAmount: 400,
          },
          {
            categorySlug: 'dining',
            categoryName: 'Dining',
            monthlyAmount: 0,
          },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Edit categories' }));
    expect(
      screen.getByRole('group', { name: 'Edit categories' }),
    ).toBeVisible();
    expect(
      screen.getByRole('checkbox', { name: 'Show earning details' }),
    ).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'Show Groceries' }),
    ).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Show Dining' })).toBeChecked();

    await user.click(screen.getByRole('checkbox', { name: 'Show Dining' }));
    await user.click(
      screen.getByRole('button', { name: 'Save category settings' }),
    );
    expect(screen.queryByText('Dining')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('checkbox', { name: 'Show earning details' }),
    );
    expect(screen.queryByText('3% cashback')).not.toBeInTheDocument();
  });

  it('shows and edits spending categories when the roster is empty', () => {
    render(
      <AccountDashboard
        availableCards={[dashboardCard()]}
        initialRoster={[]}
        initialSpend={[
          {
            categorySlug: 'groceries',
            categoryName: 'Groceries',
            monthlyAmount: 400,
          },
        ]}
      />,
    );

    expect(screen.getByText('Groceries')).toBeVisible();
    expect(screen.getByText('Add a card to see recommendations')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Edit categories' }),
    ).toBeVisible();
  });

  it('explains both covered and uncovered categories for a recommended card', async () => {
    const user = (await import('@testing-library/user-event')).default.setup();
    const candidate = {
      ...dashboardCard(),
      cardId: 2,
      slug: 'travel-card',
      cardName: 'Travel Card',
      annualFee: 25,
      rewardCategories: [
        {
          categorySlug: 'groceries',
          categoryLabel: 'Groceries',
          rewardRate: 5,
          spendCap: null,
          capPeriod: null,
          rateAfterCap: null,
        },
        {
          ...dashboardCard().rewardCategories[0],
          categorySlug: 'dining',
          categoryLabel: 'Dining',
        },
      ],
    };

    render(
      <AccountDashboard
        availableCards={[dashboardCard(), candidate]}
        initialRoster={[dashboardCard()]}
        initialSpend={[
          {
            categorySlug: 'groceries',
            categoryName: 'Groceries',
            monthlyAmount: 400,
          },
          {
            categorySlug: 'dining',
            categoryName: 'Dining',
            monthlyAmount: 100,
          },
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Recommend cards' }));

    expect(
      screen.getByText('Suggested instead of Everyday Card for Groceries.'),
    ).toBeVisible();
    expect(screen.getByText('Suggested for Dining.')).toBeVisible();
    expect(
      screen.getByText('$107 MORE net annual rewards than now'),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'View Travel Card details' }),
    ).toHaveAttribute('href', '/results#card-travel-card');
  });

  it('restores deselected categories after the dashboard remounts', async () => {
    window.localStorage.setItem(
      'ccm:dashboard:settings:user-1',
      JSON.stringify({ selectedCategorySlugs: ['groceries'] }),
    );

    render(
      <AccountDashboard
        availableCards={[dashboardCard()]}
        initialRoster={[dashboardCard()]}
        initialSpend={[
          {
            categorySlug: 'groceries',
            categoryName: 'Groceries',
            monthlyAmount: 400,
          },
          {
            categorySlug: 'dining',
            categoryName: 'Dining',
            monthlyAmount: 100,
          },
        ]}
        storageKey="ccm:dashboard:settings:user-1"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Groceries')).toBeVisible();
      expect(screen.queryByText('Dining')).not.toBeInTheDocument();
    });
  });
});
