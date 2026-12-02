import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AccountDashboardPage from '../../app/account/dashboard/page';

vi.mock('../../lib/account/data', () => ({
  getAccountDashboardData: vi.fn().mockResolvedValue({
    userId: 'user-1',
    username: 'alex',
    roster: [],
    availableCards: [],
    rewardCategories: [],
    spend: [],
    savedSurvey: null,
  }),
}));

vi.mock('../../components/account-dashboard', () => ({
  AccountDashboard: () => <div>dashboard content</div>,
}));

describe('AccountDashboardPage', () => {
  it('renders the authenticated dashboard shell with account data', async () => {
    render(await AccountDashboardPage());

    expect(
      screen.getByRole('heading', { name: 'Make every card count.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('dashboard content')).toBeInTheDocument();
  });
});
