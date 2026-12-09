import { describe, expect, it } from 'vitest';

import { filterCards, searchCards } from '../../lib/catalog/filter-cards';
import {
  getCardMatch,
  getCardMatchRating,
  rankCards,
} from '../../lib/catalog/rank-cards';
import type { SurveySubmission } from '../../lib/config/survey';
import { selectVisibleCatalogCards } from '../../lib/catalog/visibility';
import { catalogFixture } from '../fixtures/catalog';

describe('catalog selection', () => {
  it('hides inactive cards, keeps the verification flag, and orders benefits', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);

    expect(cards.map((card) => card.cardName)).toEqual([
      'Harbor Starter Card',
      'Aurora Everyday Card',
    ]);
    expect(cards[0]).toMatchObject({
      isVerified: false,
      annualFeeWaivedFirstYear: true,
      oneTimeFee: 25,
      monthlyFee: 5,
      isSecured: true,
      securityDepositMin: 49,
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
      benefits: ['First benefit', 'Second benefit'],
    });
  });
});

describe('filterCards', () => {
  it('requires every active filter to match', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);

    expect(
      filterCards(cards, ['cashback', 'no-credit-history']).map(
        (card) => card.cardName,
      ),
    ).toEqual(['Harbor Starter Card']);
  });

  it('returns every card when no filter is active', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);

    expect(filterCards(cards, [])).toHaveLength(2);
  });
});

describe('searchCards', () => {
  it('searches card names and issuers without case sensitivity', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);

    expect(searchCards(cards, 'AURORA')).toHaveLength(1);
    expect(searchCards(cards, 'harbor bank')).toHaveLength(1);
    expect(searchCards(cards, 'missing')).toEqual([]);
  });
});

describe('rankCards', () => {
  it('orders cards by survey fit before using card name as a tie breaker', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: '60001_to_80000',
      primary_goal: 'cash_back',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    };

    expect(
      rankCards(cards, {
        activeFilters: [],
        surveyAnswers,
      }).map((card) => card.cardName),
    ).toEqual(['Aurora Everyday Card', 'Harbor Starter Card']);
  });

  it('classifies cards with neutral labels instead of a rejection label', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'no_history',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'building_credit',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    };

    expect(
      getCardMatchRating(cards[0], { activeFilters: [], surveyAnswers }),
    ).toBe('Best match');
    expect(
      getCardMatch(cards[0], { activeFilters: [], surveyAnswers }).reasons,
    ).toContain('No spending categories were selected.');
    expect(
      getCardMatch(cards[0], { activeFilters: [], surveyAnswers }).mode,
    ).toBe('goal-based');
    expect(
      getCardMatchRating(cards[1], { activeFilters: [], surveyAnswers }),
    ).toBeNull();
    expect(
      getCardMatchRating(cards[0], { activeFilters: [], surveyAnswers: null }),
    ).toBeNull();
  });

  it('weights category overlap and spending above other preferences', () => {
    const cards = selectVisibleCatalogCards(catalogFixture);
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [
        { category_slug: 'groceries', monthly_amount: 500 },
      ],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: '60001_to_80000',
      primary_goal: 'cash_back',
      priority_category_slugs: ['groceries'],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    };

    expect(
      rankCards(cards, { activeFilters: [], surveyAnswers })[0].cardName,
    ).toBe('Aurora Everyday Card');
    expect(
      getCardMatchRating(cards[1], { activeFilters: [], surveyAnswers }),
    ).toBe('Best match');
  });

  it('maps online shopping to the catalog online-shopping reward category', () => {
    const card = selectVisibleCatalogCards(catalogFixture)[1];
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: true,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: '60001_to_80000',
      primary_goal: 'low_or_no_annual_fee',
      priority_category_slugs: ['online-shopping'],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: true,
        wants_travel_rewards: false,
      },
    };

    const match = getCardMatch(
      {
        ...card,
        rewardCategories: [
          {
            ...card.rewardCategories[0],
            categorySlug: 'online_shopping',
            categoryLabel: 'Online shopping',
          },
        ],
      },
      { activeFilters: [], surveyAnswers },
    );

    expect(match.hasCategoryOverlap).toBe(true);
    expect(match.rating).not.toBe('Best match');
    expect(match.mode).toBe('category-focused');
    expect(match.reasons[0]).toBe('Category match: Online shopping.');
  });

  it('treats broad travel rewards as low-confidence coverage for a specific travel type', () => {
    const card = selectVisibleCatalogCards(catalogFixture)[1];
    const match = getCardMatch(
      {
        ...card,
        rewardCategories: [
          {
            ...card.rewardCategories[0],
            categorySlug: 'travel',
            categoryLabel: 'Travel',
          },
        ],
      },
      {
        activeFilters: [],
        surveyAnswers: {
          accepts_annual_fee: true,
          card_filter_preferences: [],
          category_monthly_spend: [
            { category_slug: 'flights', monthly_amount: 300 },
          ],
          credit_score_band: 'good',
          extra_benefit_slugs: [],
          income_range: '60001_to_80000',
          primary_goal: 'travel_rewards',
          priority_category_slugs: ['flights'],
          user_filter_preferences: [],
          user_preferences: {
            accepts_annual_fee: true,
            wants_travel_rewards: true,
          },
        },
      },
    );

    expect(match.hasCategoryOverlap).toBe(true);
    expect(match.reasons).toContain(
      'General travel coverage: Flights. Check the card’s terms before applying.',
    );
  });

  it('explains when spending amounts are missing or unsupported', () => {
    const card = selectVisibleCatalogCards(catalogFixture)[1];
    const baseAnswers: SurveySubmission = {
      accepts_annual_fee: true,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: '60001_to_80000',
      primary_goal: 'low_or_no_annual_fee',
      priority_category_slugs: ['groceries'],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: true,
        wants_travel_rewards: false,
      },
    };

    expect(
      getCardMatch(card, { activeFilters: [], surveyAnswers: baseAnswers })
        .reasons,
    ).toContain('No monthly amount was provided.');
    expect(
      getCardMatch(card, {
        activeFilters: [],
        surveyAnswers: {
          ...baseAnswers,
          priority_category_slugs: ['flights'],
        },
      }).reasons,
    ).toContain('Monthly spending is not supported for this category.');
  });

  it('adds a small bonus and reason only for confirmed benefits', () => {
    const card = selectVisibleCatalogCards(catalogFixture)[1];
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: true,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: ['purchase-protection', 'balance-transfer-offer'],
      income_range: '60001_to_80000',
      primary_goal: 'low_or_no_annual_fee',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: true,
        wants_travel_rewards: false,
      },
    };
    const match = getCardMatch(
      {
        ...card,
        benefits: ['Purchase protection for 120 days'],
      },
      { activeFilters: [], surveyAnswers },
    );
    const neutralMatch = getCardMatch(card, {
      activeFilters: [],
      surveyAnswers: {
        ...surveyAnswers,
        extra_benefit_slugs: ['balance-transfer-offer'],
      },
    });

    expect(match.reasons).toContain('Purchase protection: included');
    expect(match.score).toBe(neutralMatch.score + 2);
    expect(neutralMatch.reasons).not.toContain(
      'Balance-transfer offer: included',
    );
  });
});

describe('survey reward estimates', () => {
  const card = {
    ...selectVisibleCatalogCards(catalogFixture)[1],
    annualFee: 95,
    rewardType: 'cashback' as const,
  };
  const groceries = card.rewardCategories[0];
  const surveyAnswers: SurveySubmission = {
    accepts_annual_fee: true,
    card_filter_preferences: [],
    category_monthly_spend: [
      { category_slug: 'groceries', monthly_amount: 600 },
    ],
    credit_score_band: 'good',
    extra_benefit_slugs: [],
    income_range: '60001_to_80000',
    primary_goal: 'cash_back',
    priority_category_slugs: ['groceries'],
    user_filter_preferences: [],
    user_preferences: {
      accepts_annual_fee: true,
      wants_travel_rewards: false,
    },
  };
  const context = { activeFilters: [], surveyAnswers };

  it.each([
    ['month', 500, '$500'],
    ['quarter', 1500, '$1,500'],
    ['year', 6000, '$6,000'],
  ] as const)(
    'accounts for a cap per %s in the score and explanations',
    (capPeriod, spendCap, capLabel) => {
      const cappedCard = {
        ...card,
        rewardCategories: [
          { ...groceries, rewardRate: 3, capPeriod, spendCap, rateAfterCap: 1 },
        ],
      };
      const uncappedCard = {
        ...card,
        cardName: 'Uncapped card',
        rewardCategories: [{ ...groceries, rewardRate: 2.8 }],
      };

      expect(rankCards([cappedCard, uncappedCard], context)[0]).toBe(
        uncappedCard,
      );
      expect(getCardMatch(cappedCard, context).reasons).toEqual(
        expect.arrayContaining([
          'Estimated annual rewards before fees — $192 for matched spending.',
          `Groceries cap exceeded (${capLabel} per ${capPeriod}). $1,200 of annual spending earns 1% after the cap.`,
        ]),
      );
      expect(getCardMatch(uncappedCard, context).reasons).toContain(
        'Estimated annual rewards before fees — $201.60 for matched spending.',
      );
    },
  );

  it('values points and applies an explicit zero rate above the cap', () => {
    const match = getCardMatch(
      {
        ...card,
        rewardType: 'points',
        pointValueCents: 1.25,
        rewardCategories: [
          {
            ...groceries,
            rewardRate: 3,
            capPeriod: 'year',
            spendCap: 6000,
            rateAfterCap: 0,
          },
        ],
      },
      context,
    );

    expect(match.reasons).toContain(
      'Estimated annual rewards before fees — $225 for matched spending.',
    );
    expect(match.reasons).toContain(
      'Groceries cap exceeded ($6,000 per year). $1,200 of annual spending earns 0 points per dollar after the cap.',
    );
  });

  it('explains a cap with a missing after-cap rate and scores only known earnings', () => {
    const cappedCard = {
      ...card,
      rewardCategories: [
        {
          ...groceries,
          rewardRate: 3,
          capPeriod: 'year' as const,
          spendCap: 6000,
          rateAfterCap: null,
        },
      ],
    };
    const match = getCardMatch(cappedCard, context);

    expect(match.score).toBe(
      getCardMatch(
        {
          ...cappedCard,
          rewardCategories: [
            { ...cappedCard.rewardCategories[0], rateAfterCap: 0 },
          ],
        },
        context,
      ).score,
    );
    expect(match.reasons).toContain(
      'Groceries cap exceeded ($6,000 per year). The rate for $1,200 of annual spending above the cap is unavailable.',
    );
    expect(match.reasons.join(' ')).not.toContain('Estimated annual rewards');
  });

  it('shows the estimate at exactly the cap even if the after-cap rate is missing', () => {
    const match = getCardMatch(
      {
        ...card,
        rewardCategories: [
          {
            ...groceries,
            rewardRate: 3,
            capPeriod: 'year',
            spendCap: 7200,
            rateAfterCap: null,
          },
        ],
      },
      context,
    );

    expect(match.reasons).toContain(
      'Estimated annual rewards before fees — $216 for matched spending.',
    );
    expect(match.reasons.join(' ')).not.toContain('cap exceeded');
  });

  it('omits the estimate when spending or the point value is missing', () => {
    const missingSpend = getCardMatch(card, {
      ...context,
      surveyAnswers: { ...surveyAnswers, category_monthly_spend: [] },
    });
    const missingPointValue = getCardMatch(
      { ...card, rewardType: 'points', pointValueCents: null },
      context,
    );

    expect(missingSpend.reasons.join(' ')).not.toContain(
      'Estimated annual rewards',
    );
    expect(missingPointValue.reasons.join(' ')).not.toContain(
      'Estimated annual rewards',
    );
  });
});
