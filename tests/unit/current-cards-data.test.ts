import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authClient, createAuthServerClient, getCatalogData } = vi.hoisted(
  () => ({
    authClient: {
      auth: { getUser: vi.fn() },
      from: vi.fn(),
    },
    createAuthServerClient: vi.fn(),
    getCatalogData: vi.fn(),
  }),
);

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../../lib/auth/server', () => ({ createAuthServerClient }));
vi.mock('../../lib/data/catalog', () => ({ getCatalogData }));
vi.mock('../../lib/catalog/visibility', () => ({
  selectVisibleCatalogCards: vi.fn((catalog) => catalog.cards),
}));

import {
  getAccountDashboardData,
  getCurrentCardsPageData,
  mergeAccountSpend,
} from '../../lib/account/data';

describe('getCurrentCardsPageData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createAuthServerClient.mockResolvedValue(authClient);
    authClient.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: { username: 'alex' } } },
    });
    authClient.from.mockImplementation((table: string) => {
      if (table === 'user_card_roster') {
        return {
          select: vi.fn(() => ({
            eq: vi
              .fn()
              .mockResolvedValue({ data: [{ card_id: 7 }], error: null }),
          })),
        };
      }
      throw new Error(`Unexpected database table: ${table}`);
    });
    getCatalogData.mockResolvedValue({
      cards: [
        {
          cardId: 7,
          cardName: 'Test Card',
          issuer: 'Test issuer',
          isActive: true,
        },
      ],
      rewardCategories: [],
    });
  });

  it('loads current cards without querying saved spending answers', async () => {
    await expect(getCurrentCardsPageData()).resolves.toMatchObject({
      userId: 'user-1',
      roster: [{ cardId: 7 }],
      availableCards: [{ cardId: 7 }],
      rewardCategories: [],
    });

    expect(authClient.from).toHaveBeenCalledTimes(1);
    expect(authClient.from).toHaveBeenCalledWith('user_card_roster');
  });
});

describe('getAccountDashboardData', () => {
  const spending = {
    data: [{ category_id: 21, monthly_amount: '450' }],
    error: null as { message: string } | null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    spending.data = [{ category_id: 21, monthly_amount: '450' }];
    spending.error = null;
    createAuthServerClient.mockResolvedValue(authClient);
    authClient.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: { username: 'alex' } } },
    });
    authClient.from.mockImplementation((table: string) => ({
      select: vi.fn(() => ({
        eq: vi.fn((column: string, value: string) => {
          expect(column).toBe('user_id');
          expect(value).toBe('user-1');
          if (table === 'user_preferences') {
            return {
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: {
                  code: '42703',
                  message: 'column survey_answers does not exist',
                },
              }),
            };
          }
          if (table === 'user_category_spend') return Promise.resolve(spending);
          if (table === 'user_card_roster')
            return Promise.resolve({ data: [{ card_id: 7 }], error: null });
          throw new Error(`Unexpected database table: ${table}`);
        }),
      })),
    }));
    getCatalogData.mockResolvedValue({
      cards: [{ cardId: 7, cardName: 'Test Card' }],
      rewardCategories: [
        {
          category_id: 21,
          category_name: 'Groceries',
          slug: 'groceries',
          display_order: 1,
        },
      ],
    });
  });

  it('loads roster and spending when saved-survey columns are unavailable', async () => {
    await expect(getAccountDashboardData()).resolves.toMatchObject({
      userId: 'user-1',
      username: 'alex',
      roster: [{ cardId: 7 }],
      spend: [{ categorySlug: 'groceries', monthlyAmount: 450 }],
    });
    expect(authClient.from).not.toHaveBeenCalledWith('user_preferences');
  });

  it('opens with zero spending when the user has no saved spending', async () => {
    spending.data = [];
    await expect(getAccountDashboardData()).resolves.toMatchObject({
      spend: [{ categorySlug: 'groceries', monthlyAmount: 0 }],
    });
  });

  it('still reports failures to load the spending used by reward calculations', async () => {
    spending.error = { message: 'Spending query failed' };
    await expect(getAccountDashboardData()).rejects.toThrow(
      'Unable to load your saved spending answers.',
    );
  });
});

describe('mergeAccountSpend', () => {
  it('keeps every catalog category and fills missing survey values with zero', () => {
    expect(
      mergeAccountSpend(
        [{ category_id: 21, monthly_amount: 450 }],
        [
          {
            category_id: 21,
            category_name: 'Groceries',
            slug: 'groceries',
            display_order: 1,
          },
          {
            category_id: 22,
            category_name: 'Dining',
            slug: 'dining',
            display_order: 2,
          },
        ],
      ),
    ).toEqual([
      {
        categorySlug: 'groceries',
        categoryName: 'Groceries',
        monthlyAmount: 450,
      },
      { categorySlug: 'dining', categoryName: 'Dining', monthlyAmount: 0 },
    ]);
  });
});
