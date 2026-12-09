import { describe, expect, it } from 'vitest';

import {
  calculateDashboardRewards,
  calculateIncrementalAnnualRewards,
} from '../../lib/account/rewards';
import type { CatalogCard } from '../../lib/catalog/types';

function card(overrides: Partial<CatalogCard>): CatalogCard {
  return {
    cardId: 1,
    slug: 'test-card',
    issuer: 'Test Bank',
    cardName: 'Test Card',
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
    rewardCategories: [],
    benefits: [],
    filterSlugs: [],
    ...overrides,
  };
}

describe('calculateDashboardRewards', () => {
  it('values capped travel points and switches to cash back afterward', () => {
    const groceries = {
      categorySlug: 'groceries',
      categoryLabel: 'Groceries',
      rewardRate: 4,
      spendCap: 300,
      capPeriod: 'month' as const,
      rateAfterCap: 1,
    };
    const travel = card({
      slug: 'amex-gold',
      cardName: 'Amex Gold',
      rewardType: 'points',
      rewardCategories: [groceries],
    });
    const cash = card({
      cardId: 2,
      rewardCategories: [
        {
          ...groceries,
          categorySlug: 'other',
          rewardRate: 3,
          spendCap: null,
          capPeriod: null,
        },
      ],
    });
    const spend = [
      {
        categorySlug: 'groceries',
        categoryName: 'Groceries',
        monthlyAmount: 500,
      },
    ];

    const result = calculateDashboardRewards({ roster: [travel, cash], spend });

    expect(result.pointsEarned).toBe(14400);
    expect(result.pointsValue).toBeCloseTo(237.6);
    expect(result.cashbackValue).toBe(72);
    expect(result.categories[0].allocations).toMatchObject([
      {
        cardName: 'Amex Gold',
        annualSpend: 3600,
        annualCap: 3600,
        redemption: { label: 'Avianca LifeMiles transfer', centsPerUnit: 1.65 },
      },
      { cardName: 'Test Card', annualSpend: 2400, rewardRate: 3 },
    ]);
    expect(
      calculateIncrementalAnnualRewards({
        candidate: cash,
        roster: [travel],
        spend,
      }),
    ).toMatchObject({
      incrementalRewardsValue: expect.closeTo(32.4),
      suggestedCategories: [{ currentCardName: 'Amex Gold' }],
    });
  });

  it('chooses the highest-value roster card for each category', () => {
    const result = calculateDashboardRewards({
      roster: [
        card({
          cardId: 1,
          cardName: 'Everyday Card',
          rewardCategories: [
            {
              categorySlug: 'groceries',
              categoryLabel: 'Groceries',
              rewardRate: 2,
              spendCap: null,
              capPeriod: null,
              rateAfterCap: null,
            },
          ],
        }),
        card({
          cardId: 2,
          cardName: 'Grocery Card',
          rewardCategories: [
            {
              categorySlug: 'groceries',
              categoryLabel: 'Groceries',
              rewardRate: 5,
              spendCap: null,
              capPeriod: null,
              rateAfterCap: null,
            },
          ],
        }),
      ],
      spend: [
        {
          categoryName: 'Groceries',
          categorySlug: 'groceries',
          monthlyAmount: 500,
        },
      ],
    });

    expect(result.categories).toEqual([
      expect.objectContaining({
        categoryName: 'Groceries',
        cardName: 'Grocery Card',
        annualRewardValue: 300,
        cashbackValue: 300,
      }),
    ]);
    expect(result.totalRewardsValue).toBe(300);
    expect(result.netAnnualRewards).toBe(300);
  });

  it('converts points to dollars and subtracts annual fees', () => {
    const result = calculateDashboardRewards({
      roster: [
        card({
          rewardType: 'points',
          pointValueCents: 1.25,
          annualFee: 95,
          rewardCategories: [
            {
              categorySlug: 'travel',
              categoryLabel: 'Travel',
              rewardRate: 3,
              spendCap: null,
              capPeriod: null,
              rateAfterCap: null,
            },
          ],
        }),
      ],
      spend: [
        { categoryName: 'Travel', categorySlug: 'travel', monthlyAmount: 200 },
      ],
    });

    expect(result.pointsEarned).toBe(7200);
    expect(result.pointsValue).toBe(90);
    expect(result.netAnnualRewards).toBe(-5);
    expect(result.annualFees).toBe(95);
  });

  it('applies a monthly cap and after-cap rate', () => {
    const result = calculateDashboardRewards({
      roster: [
        card({
          rewardCategories: [
            {
              categorySlug: 'groceries',
              categoryLabel: 'Groceries',
              rewardRate: 5,
              spendCap: 300,
              capPeriod: 'month',
              rateAfterCap: 1,
            },
          ],
        }),
      ],
      spend: [
        {
          categoryName: 'Groceries',
          categorySlug: 'groceries',
          monthlyAmount: 500,
        },
      ],
    });

    expect(result.totalRewardsValue).toBe(204);
  });

  it('counts only the additional value above the current roster by category', () => {
    const result = calculateIncrementalAnnualRewards({
      candidate: card({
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
        ],
      }),
      roster: [
        card({
          cardId: 2,
          cardName: 'Lower Rewards Card',
          rewardCategories: [
            {
              categorySlug: 'groceries',
              categoryLabel: 'Groceries',
              rewardRate: 2,
              spendCap: null,
              capPeriod: null,
              rateAfterCap: null,
            },
          ],
        }),
        card({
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
        }),
      ],
      spend: [
        {
          categoryName: 'Groceries',
          categorySlug: 'groceries',
          monthlyAmount: 500,
        },
      ],
    });

    expect(result.incrementalRewardsValue).toBe(120);
    expect(result.suggestedCategories).toEqual([
      {
        categorySlug: 'groceries',
        categoryName: 'Groceries',
        currentCardName: 'Test Card',
      },
    ]);
    expect(result.annualFee).toBe(25);
    expect(result.netAnnualRewards).toBe(95);
  });

  it('does not credit categories where the candidate is worse than the roster', () => {
    const result = calculateIncrementalAnnualRewards({
      candidate: card({
        rewardCategories: [
          {
            categorySlug: 'groceries',
            categoryLabel: 'Groceries',
            rewardRate: 2,
            spendCap: null,
            capPeriod: null,
            rateAfterCap: null,
          },
          {
            categorySlug: 'travel',
            categoryLabel: 'Travel',
            rewardRate: 4,
            spendCap: null,
            capPeriod: null,
            rateAfterCap: null,
          },
        ],
      }),
      roster: [
        card({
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
        }),
      ],
      spend: [
        {
          categoryName: 'Groceries',
          categorySlug: 'groceries',
          monthlyAmount: 500,
        },
        { categoryName: 'Travel', categorySlug: 'travel', monthlyAmount: 100 },
      ],
    });

    expect(result.incrementalRewardsValue).toBe(48);
    expect(result.suggestedCategories).toEqual([
      { categorySlug: 'travel', categoryName: 'Travel', currentCardName: null },
    ]);
    expect(result.netAnnualRewards).toBe(48);
  });
});
