import type { AccountSpendSummary } from './types';
import type { CatalogCard, RewardCapPeriod } from '../catalog/types';

const PERIODS_PER_YEAR: Record<RewardCapPeriod, number> = {
  month: 12,
  quarter: 4,
  year: 1,
};

const TRANSFER_VALUATIONS =
  'https://thepointsguy.com/loyalty-programs/monthly-valuations';

// December 2026 partner benchmarks. Ratios express partner units per card unit.
// https://thepointsguy.com/credit-cards/credit-card-transfer-partners
const lifeMiles = {
  label: 'Avianca LifeMiles transfer',
  cents: 1.65,
  ratio: 1,
};
const flyingBlue = { label: 'Flying Blue transfer', cents: 1.45, ratio: 1 };
const accor = {
  label: 'Accor Live Limitless transfer',
  cents: 2.2,
  ratio: 0.5,
};
const capitalOne = [lifeMiles, flyingBlue, accor];
const transferOptions: Readonly<
  Partial<
    Record<string, readonly { label: string; cents: number; ratio: number }[]>
  >
> = {
  'amex-gold': [
    lifeMiles,
    flyingBlue,
    { label: 'Hilton Honors transfer', cents: 0.4, ratio: 2 },
  ],
  'capital-one-venture': capitalOne,
  'capital-one-ventureone': capitalOne,
  'chase-sapphire-preferred': [
    { label: 'Virgin Atlantic Flying Club transfer', cents: 1.5, ratio: 1 },
    flyingBlue,
    { label: 'World of Hyatt transfer', cents: 1.65, ratio: 0.75 },
  ],
  'citi-strata-premier': [lifeMiles, flyingBlue, accor],
};

interface RedemptionEstimate {
  centsPerUnit: number;
  label: string;
  sourceUrl?: string;
}

interface RewardTier {
  card: CatalogCard;
  rewardRate: number;
  annualCap: number | null;
  redemption: RedemptionEstimate | null;
  centsPerDollar: number;
}

interface RewardAllocation extends RewardTier {
  cardName: string;
  annualSpend: number;
  units: number;
  value: number;
}

export interface DashboardCategoryReward {
  categoryName: string;
  categorySlug: string;
  monthlyAmount: number;
  cardName: string;
  allocations: RewardAllocation[];
  annualRewardValue: number;
  unallocatedAnnualSpend: number;
  cashbackValue: number;
  pointsEarned: number;
  pointsValue: number;
}

export interface DashboardRewards {
  categories: DashboardCategoryReward[];
  cashbackValue: number;
  pointsEarned: number;
  pointsValue: number;
  totalRewardsValue: number;
  annualFees: number;
  netAnnualRewards: number;
}

export interface IncrementalAnnualRewards {
  incrementalRewardsValue: number;
  annualFee: number;
  netAnnualRewards: number;
  suggestedCategories: {
    categorySlug: string;
    categoryName: string;
    currentCardName: string | null;
  }[];
}

function redemptionEstimate(card: CatalogCard): RedemptionEstimate | null {
  if (card.rewardType !== 'points' && card.rewardType !== 'miles') return null;

  let estimate: RedemptionEstimate | null = card.pointValueCents
    ? {
        centsPerUnit: card.pointValueCents,
        label: 'Catalog redemption estimate',
      }
    : null;
  for (const { label, cents, ratio } of transferOptions[card.slug] ?? []) {
    const centsPerUnit = cents * ratio;
    if (centsPerUnit > (estimate?.centsPerUnit ?? 0)) {
      estimate = { centsPerUnit, label, sourceUrl: TRANSFER_VALUATIONS };
    }
  }
  return estimate;
}

function rewardTiers(card: CatalogCard, categorySlug: string): RewardTier[] {
  const redemption = redemptionEstimate(card);
  const centsPerUnit =
    card.rewardType === 'cashback' ? 1 : (redemption?.centsPerUnit ?? 0);
  if (centsPerUnit <= 0) return [];

  const base = card.rewardCategories.find(
    (reward) => reward.categorySlug === 'other' && reward.spendCap === null,
  );
  const reward =
    card.rewardCategories.find((item) => item.categorySlug === categorySlug) ??
    base;
  if (!reward) return [];

  const annualCap =
    reward.spendCap !== null && reward.capPeriod !== null
      ? Math.round(reward.spendCap * PERIODS_PER_YEAR[reward.capPeriod] * 100) /
        100
      : null;
  const afterCapRate = reward.rateAfterCap ?? base?.rewardRate ?? 0;
  const rates = [{ rewardRate: reward.rewardRate, annualCap }];
  if (annualCap !== null && afterCapRate === reward.rewardRate) {
    rates[0].annualCap = null;
  } else if (annualCap !== null && afterCapRate > 0) {
    rates.push({ rewardRate: afterCapRate, annualCap: null });
  }

  return rates.map((tier) => ({
    ...tier,
    card,
    redemption,
    centsPerDollar: tier.rewardRate * centsPerUnit,
  }));
}

function allocateRewards(
  cards: CatalogCard[],
  categorySlug: string,
  monthlyAmount: number,
) {
  const annualSpendCents = Math.round(monthlyAmount * 1200);
  let remainingCents = annualSpendCents;
  const tiers = cards
    .flatMap((card) => rewardTiers(card, categorySlug))
    .filter(({ centsPerDollar }) => centsPerDollar > 0)
    .sort((left, right) => right.centsPerDollar - left.centsPerDollar);

  const allocations: RewardAllocation[] = [];
  // Each tier has a constant return, so the highest available rate wins until
  // it runs out of eligible spend.
  for (const tier of tiers) {
    if (remainingCents === 0) break;
    const spendCents = Math.min(
      remainingCents,
      tier.annualCap === null
        ? remainingCents
        : Math.round(tier.annualCap * 100),
    );
    if (spendCents <= 0) continue;
    const annualSpend = spendCents / 100;
    allocations.push({
      ...tier,
      cardName: tier.card.cardName,
      annualSpend,
      units: annualSpend * tier.rewardRate,
      value: (annualSpend * tier.centsPerDollar) / 100,
    });
    remainingCents -= spendCents;
  }
  return { allocations, unallocatedAnnualSpend: remainingCents / 100 };
}

export function calculateIncrementalAnnualRewards({
  candidate,
  roster,
  spend,
}: {
  candidate: CatalogCard;
  roster: CatalogCard[];
  spend: AccountSpendSummary[];
}): IncrementalAnnualRewards {
  let incrementalRewardsValue = 0;
  const suggestedCategories: IncrementalAnnualRewards['suggestedCategories'] =
    [];
  const expandedRoster = [...roster, candidate];

  for (const { categorySlug, categoryName, monthlyAmount } of spend) {
    if (monthlyAmount <= 0) continue;

    const current = allocateRewards(
      roster,
      categorySlug,
      monthlyAmount,
    ).allocations;
    const expanded = allocateRewards(
      expandedRoster,
      categorySlug,
      monthlyAmount,
    ).allocations;
    const improvement =
      expanded.reduce((total, item) => total + item.value, 0) -
      current.reduce((total, item) => total + item.value, 0);
    if (improvement <= 1e-9) continue;

    const displaced = current.find(
      (item) =>
        item.annualSpend >
        (expanded.find(
          ({ card, annualCap }) =>
            card === item.card && annualCap === item.annualCap,
        )?.annualSpend ?? 0),
    );
    incrementalRewardsValue += improvement;
    suggestedCategories.push({
      categorySlug,
      categoryName,
      currentCardName: displaced?.cardName ?? null,
    });
  }

  return {
    incrementalRewardsValue,
    annualFee: candidate.annualFee,
    netAnnualRewards: incrementalRewardsValue - candidate.annualFee,
    suggestedCategories,
  };
}

export function calculateDashboardRewards({
  roster,
  spend,
}: {
  roster: CatalogCard[];
  spend: AccountSpendSummary[];
}): DashboardRewards {
  const categories = spend
    .filter((item) => item.monthlyAmount > 0)
    .map((item) => {
      const { allocations, unallocatedAnnualSpend } = allocateRewards(
        roster,
        item.categorySlug,
        item.monthlyAmount,
      );
      const cashback = allocations.filter(
        ({ card }) => card.rewardType === 'cashback',
      );
      const travel = allocations.filter(
        ({ redemption }) => redemption !== null,
      );
      const cashbackValue = cashback.reduce(
        (total, allocation) => total + allocation.value,
        0,
      );
      const pointsValue = travel.reduce(
        (total, allocation) => total + allocation.value,
        0,
      );

      return {
        ...item,
        cardName:
          allocations[0]?.cardName ??
          'No roster reward with an estimated value',
        allocations,
        unallocatedAnnualSpend,
        annualRewardValue: cashbackValue + pointsValue,
        cashbackValue,
        pointsEarned: travel.reduce(
          (total, allocation) => total + allocation.units,
          0,
        ),
        pointsValue,
      };
    });

  const cashbackValue = categories.reduce(
    (total, item) => total + item.cashbackValue,
    0,
  );
  const pointsEarned = categories.reduce(
    (total, item) => total + item.pointsEarned,
    0,
  );
  const pointsValue = categories.reduce(
    (total, item) => total + item.pointsValue,
    0,
  );
  const totalRewardsValue = cashbackValue + pointsValue;
  const annualFees = roster.reduce((total, card) => total + card.annualFee, 0);

  return {
    categories,
    cashbackValue,
    pointsEarned,
    pointsValue,
    totalRewardsValue,
    annualFees,
    netAnnualRewards: totalRewardsValue - annualFees,
  };
}
