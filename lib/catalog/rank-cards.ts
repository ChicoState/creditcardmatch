import {
  EXTRA_BENEFIT_OPTIONS,
  SURVEY_CATEGORIES,
  type SurveySubmission,
} from '../config/survey';
import {
  GENERAL_TRAVEL_CATEGORY_SLUG,
  getCatalogCategorySlugs,
  getConfirmedBenefitSlugs,
  isTravelSurveyCategory,
} from './filter-definitions';
import { calculateAnnualReward } from './reward-value';
import type { CardRewardCategory, CatalogCard, CreditLevel } from './types';

export interface RankingContext {
  activeFilters: string[];
  surveyAnswers: SurveySubmission | null;
}

export type CardMatchRating = 'Best match' | 'Okay' | null;
export type CardMatchMode = 'goal-based' | 'category-focused';

export interface CardMatch {
  mode: CardMatchMode | null;
  rating: CardMatchRating;
  score: number;
  maximumScore: number;
  hasCategoryOverlap: boolean;
  reasons: string[];
}

const CREDIT_LEVEL_SCORE: Record<string, number> = {
  none: 0,
  no_history: 0,
  new_to_credit: 0,
  poor: 0,
  fair: 1,
  good: 2,
  excellent: 3,
  very_good: 3,
  exceptional: 3,
};

const BEST_MATCH_THRESHOLD = 75;
const OKAY_THRESHOLD = 40;
const CATEGORY_WEIGHT = 40;
const SPENDING_WEIGHT = 35;
const CREDIT_WEIGHT = 15;
const PREFERENCE_WEIGHT = 10;
const BENEFIT_WEIGHT = 2;

interface Criterion {
  maximumScore: number;
  reason: string;
  score: number;
}

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function formatCurrency(value: number): string {
  return currency.format(value).replace(/\.00$/, '');
}

function capReason(
  reward: CardRewardCategory,
  spendAboveCap: number,
  rewardType: CatalogCard['rewardType'],
): string[] {
  if (spendAboveCap === 0 || reward.spendCap === null) return [];

  const cap = `${reward.categoryLabel} cap exceeded (${formatCurrency(reward.spendCap)} per ${reward.capPeriod}).`;
  const spending = `${formatCurrency(spendAboveCap)} of annual spending`;
  const rate = reward.rateAfterCap;
  if (rate === null) {
    return [`${cap} The rate for ${spending} above the cap is unavailable.`];
  }

  const unit = rewardType === 'miles' ? 'mile' : 'point';
  const rateLabel =
    rewardType === 'cashback'
      ? `${rate}%`
      : `${rate} ${unit}${rate === 1 ? '' : 's'} per dollar`;
  return [`${cap} ${spending} earns ${rateLabel} after the cap.`];
}

function categoryCriteria(
  card: CatalogCard,
  surveyAnswers: SurveySubmission,
): {
  criteria: Criterion[];
  rewardReasons: string[];
  hasCategoryOverlap: boolean;
  hasLowConfidenceCategoryMatch: boolean;
  mode: CardMatchMode;
} {
  const spendingByCategory = new Map(
    surveyAnswers.category_monthly_spend.map((item) => [
      item.category_slug,
      item.monthly_amount,
    ]),
  );
  const selectedCategories = surveyAnswers.priority_category_slugs;

  if (selectedCategories.length === 0) {
    return {
      criteria: [
        {
          maximumScore: 0,
          score: 0,
          reason: 'No spending categories were selected.',
        },
      ],
      rewardReasons: [],
      hasCategoryOverlap: true,
      hasLowConfidenceCategoryMatch: false,
      mode: 'goal-based',
    };
  }

  const totalSpend = selectedCategories.reduce(
    (total, categorySlug) =>
      total + (spendingByCategory.get(categorySlug) ?? 0),
    0,
  );
  const exactMatchedCategories = selectedCategories.filter((categorySlug) =>
    card.rewardCategories.some((reward) =>
      getCatalogCategorySlugs(categorySlug).includes(reward.categorySlug),
    ),
  );
  const generalTravelCategories = selectedCategories.filter(
    (categorySlug) =>
      isTravelSurveyCategory(categorySlug) &&
      card.rewardCategories.some(
        (reward) => reward.categorySlug === GENERAL_TRAVEL_CATEGORY_SLUG,
      ),
  );
  const matchedSurveyCategories = [
    ...new Set([...exactMatchedCategories, ...generalTravelCategories]),
  ];
  const matchedRewards = card.rewardCategories.filter((reward) =>
    selectedCategories.some(
      (categorySlug) =>
        getCatalogCategorySlugs(categorySlug).includes(reward.categorySlug) ||
        (isTravelSurveyCategory(categorySlug) &&
          reward.categorySlug === GENERAL_TRAVEL_CATEGORY_SLUG),
    ),
  );
  const matchedRewardSpending = matchedRewards.map((reward) => {
    const matchingCategories = selectedCategories.filter(
      (categorySlug) =>
        getCatalogCategorySlugs(categorySlug).includes(reward.categorySlug) ||
        (isTravelSurveyCategory(categorySlug) &&
          reward.categorySlug === GENERAL_TRAVEL_CATEGORY_SLUG),
    );
    const monthlySpend = Math.max(
      0,
      ...matchingCategories.map(
        (categorySlug) => spendingByCategory.get(categorySlug) ?? 0,
      ),
    );
    return { reward, monthlySpend };
  });
  const matchedSpend = matchedRewardSpending.reduce(
    (total, { reward, monthlySpend }) =>
      total +
      monthlySpend *
        (reward.categorySlug === GENERAL_TRAVEL_CATEGORY_SLUG ? 0.5 : 1),
    0,
  );
  const overlapRatio =
    totalSpend === 0
      ? matchedSurveyCategories.length / selectedCategories.length
      : matchedSpend / totalSpend;
  const matchedLabels = matchedSurveyCategories.map(
    (categorySlug) =>
      SURVEY_CATEGORIES.find((category) => category.slug === categorySlug)
        ?.label ?? categorySlug,
  );
  const generalTravelLabels = generalTravelCategories.map(
    (categorySlug) =>
      SURVEY_CATEGORIES.find((category) => category.slug === categorySlug)
        ?.label ?? categorySlug,
  );
  const supportedCategories = selectedCategories.filter(
    (categorySlug) =>
      SURVEY_CATEGORIES.find((category) => category.slug === categorySlug)
        ?.supportsSavedSpend,
  );
  const unsupportedCategories = selectedCategories.filter(
    (categorySlug) => !supportedCategories.includes(categorySlug),
  );
  const missingSpendAmount = supportedCategories.some((categorySlug) => {
    const amount = spendingByCategory.get(categorySlug);
    return amount === undefined || amount <= 0;
  });
  const spendingReason = missingSpendAmount
    ? 'No monthly amount was provided.'
    : unsupportedCategories.length === selectedCategories.length
      ? 'Monthly spending is not supported for this category.'
      : unsupportedCategories.length > 0
        ? 'Monthly spending is not supported for some selected categories.'
        : 'Monthly spending is used to estimate rewards.';

  const annualRewards = matchedRewardSpending
    .filter(({ monthlySpend }) => monthlySpend > 0)
    .map(({ reward, monthlySpend }) => ({
      reward,
      ...calculateAnnualReward(card, reward, monthlySpend, 0),
    }));
  const annualRewardValue = annualRewards.reduce(
    (total, { value }) => total + value,
    0,
  );
  const rewardValueRate =
    totalSpend === 0 ? 0 : (annualRewardValue * 100) / (totalSpend * 12);
  const spendingFit = overlapRatio * Math.min(rewardValueRate / 5, 1);
  const rewardReasons = annualRewards.flatMap(({ reward, spendAboveCap }) =>
    capReason(reward, spendAboveCap, card.rewardType),
  );
  const canValueRewards =
    card.rewardType === 'cashback' ||
    ((card.rewardType === 'points' || card.rewardType === 'miles') &&
      card.pointValueCents !== null);
  if (
    canValueRewards &&
    annualRewards.length > 0 &&
    annualRewards.every(
      ({ reward, spendAboveCap }) =>
        reward.categorySlug !== GENERAL_TRAVEL_CATEGORY_SLUG &&
        (spendAboveCap === 0 || reward.rateAfterCap !== null),
    )
  ) {
    rewardReasons.unshift(
      `Estimated annual rewards before fees — ${formatCurrency(annualRewardValue)} for matched spending.`,
    );
  }

  return {
    hasCategoryOverlap: matchedRewards.length > 0,
    hasLowConfidenceCategoryMatch: generalTravelCategories.length > 0,
    mode: 'category-focused',
    rewardReasons,
    criteria: [
      {
        maximumScore: CATEGORY_WEIGHT,
        score: overlapRatio * CATEGORY_WEIGHT,
        reason:
          generalTravelLabels.length > 0
            ? `General travel coverage: ${generalTravelLabels.join(', ')}. Check the card’s terms before applying.`
            : matchedLabels.length > 0
              ? `Category match: ${matchedLabels.join(', ')}.`
              : 'No matching category rewards were found.',
      },
      {
        maximumScore: SPENDING_WEIGHT,
        score: spendingFit * SPENDING_WEIGHT,
        reason: spendingReason,
      },
    ],
  };
}

function creditCriterion(
  card: CatalogCard,
  surveyAnswers: SurveySubmission,
): { criterion: Criterion; status: 'fit' | 'unknown' | 'outside' } {
  const userLevel = surveyAnswers.credit_score_band;
  if (userLevel === 'unsure' || !(userLevel in CREDIT_LEVEL_SCORE)) {
    return {
      status: 'unknown',
      criterion: {
        maximumScore: CREDIT_WEIGHT,
        score: 8,
        reason: 'Credit range: unknown, so this card is rated Okay',
      },
    };
  }

  const requiredLevel = card.creditLevelRequired ?? 'none';
  const userScore = CREDIT_LEVEL_SCORE[userLevel];
  const requiredScore = CREDIT_LEVEL_SCORE[requiredLevel];
  const fits = userScore >= requiredScore;

  return {
    status: fits ? 'fit' : 'outside',
    criterion: {
      maximumScore: CREDIT_WEIGHT,
      score: fits ? CREDIT_WEIGHT : 3,
      reason: fits
        ? 'Credit range: confirmed fit'
        : 'Credit range: outside the preferred range',
    },
  };
}

function preferenceCriteria(
  card: CatalogCard,
  surveyAnswers: SurveySubmission,
): Criterion[] {
  const annualFeeFits =
    surveyAnswers.accepts_annual_fee || card.annualFee === 0;
  const goalFits =
    (surveyAnswers.primary_goal === 'cash_back' &&
      card.rewardType === 'cashback') ||
    (surveyAnswers.primary_goal === 'travel_rewards' &&
      (card.rewardType === 'points' || card.rewardType === 'miles')) ||
    (surveyAnswers.primary_goal === 'building_credit' &&
      (card.isSecured || card.creditLevelRequired === 'none')) ||
    (surveyAnswers.primary_goal === 'low_or_no_annual_fee' &&
      card.annualFee === 0) ||
    (surveyAnswers.primary_goal === 'intro_0_apr' &&
      card.introOffer?.includes('0%'));

  return [
    {
      maximumScore: PREFERENCE_WEIGHT / 2,
      score: annualFeeFits ? PREFERENCE_WEIGHT / 2 : 0,
      reason: annualFeeFits
        ? 'Annual fee: matches your preference'
        : 'Annual fee: does not match your preference',
    },
    {
      maximumScore: PREFERENCE_WEIGHT / 2,
      score: goalFits ? PREFERENCE_WEIGHT / 2 : 0,
      reason: goalFits
        ? 'Primary goal: matches your preference'
        : 'Primary goal: rewards may not match your preference',
    },
  ];
}

function benefitCriteria(
  card: CatalogCard,
  surveyAnswers: SurveySubmission,
): Criterion[] {
  const confirmedBenefits = getConfirmedBenefitSlugs(card.benefits);

  return surveyAnswers.extra_benefit_slugs
    .filter((benefitSlug) => confirmedBenefits.includes(benefitSlug))
    .map((benefitSlug) => ({
      maximumScore: BENEFIT_WEIGHT,
      score: BENEFIT_WEIGHT,
      reason: `${
        EXTRA_BENEFIT_OPTIONS.find((option) => option.value === benefitSlug)
          ?.label ?? benefitSlug
      }: included`,
    }));
}

export function getCardMatch(
  card: CatalogCard,
  context: RankingContext,
): CardMatch {
  if (!context.surveyAnswers) {
    return {
      mode: null,
      rating: null,
      score: 0,
      maximumScore: 0,
      hasCategoryOverlap: true,
      reasons: [],
    };
  }

  const categories = categoryCriteria(card, context.surveyAnswers);
  const credit = creditCriterion(card, context.surveyAnswers);
  const criteria = [
    ...categories.criteria,
    credit.criterion,
    ...preferenceCriteria(card, context.surveyAnswers),
    ...benefitCriteria(card, context.surveyAnswers),
  ];
  const score = criteria.reduce(
    (total, criterion) => total + criterion.score,
    0,
  );
  const maximumScore = criteria.reduce(
    (total, criterion) => total + criterion.maximumScore,
    0,
  );
  const percentage = maximumScore === 0 ? 0 : (score / maximumScore) * 100;
  const rating =
    categories.hasCategoryOverlap &&
    !categories.hasLowConfidenceCategoryMatch &&
    credit.status === 'fit' &&
    percentage >= BEST_MATCH_THRESHOLD
      ? 'Best match'
      : categories.hasCategoryOverlap && percentage >= OKAY_THRESHOLD
        ? 'Okay'
        : null;

  return {
    mode: categories.mode,
    rating,
    score,
    maximumScore,
    hasCategoryOverlap: categories.hasCategoryOverlap,
    reasons: [
      ...criteria.map((criterion) => criterion.reason),
      ...categories.rewardReasons,
    ],
  };
}

export function getCardMatchRating(
  card: CatalogCard,
  context: RankingContext,
): CardMatchRating {
  return getCardMatch(card, context).rating;
}

export function rankCards(
  cards: CatalogCard[],
  context: RankingContext,
): CatalogCard[] {
  return [...cards].sort((left, right) => {
    const scoreDifference =
      getCardMatch(right, context).score - getCardMatch(left, context).score;

    return scoreDifference || left.cardName.localeCompare(right.cardName);
  });
}

export function cardsWithCategoryOverlap(
  cards: CatalogCard[],
  surveyAnswers: SurveySubmission,
): CatalogCard[] {
  return cards.filter(
    (card) =>
      getCardMatch(card, { activeFilters: [], surveyAnswers })
        .hasCategoryOverlap,
  );
}
