import type { AccountSpendSummary } from './types';
import type { CatalogCard, CardRewardCategory } from '../catalog/types';
import { calculateAnnualReward } from '../catalog/reward-value';

export interface DashboardCategoryReward {
  categoryName: string;
  categorySlug: string;
  monthlyAmount: number;
  cardId: number | null;
  cardName: string;
  rewardType: CatalogCard['rewardType'];
  earningDetail: string | null;
  annualRewardValue: number;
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

interface RewardAmount {
  value: number;
  units: number;
}

function earningDetail(card: CatalogCard, reward: CardRewardCategory): string {
  const rate = reward.rewardRate.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  });
  if (card.rewardType === 'cashback') return `${rate}% cashback`;
  if (card.rewardType === 'miles') return `${rate}x miles`;
  return `${rate}x points`;
}

function bestReward(
  cards: CatalogCard[],
  categorySlug: string,
  monthlyAmount: number,
): {
  card: CatalogCard;
  reward: CardRewardCategory;
  amount: RewardAmount;
} | null {
  return (
    cards
      .flatMap((card) =>
        card.rewardCategories
          .filter((reward) => reward.categorySlug === categorySlug)
          .map((reward) => ({
            card,
            reward,
            amount: calculateAnnualReward(
              card,
              reward,
              monthlyAmount,
              reward.rewardRate,
            ),
          })),
      )
      .sort((left, right) => right.amount.value - left.amount.value)[0] ?? null
  );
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

  for (const { categorySlug, categoryName, monthlyAmount } of spend) {
    if (monthlyAmount <= 0) continue;

    const candidateReward = bestReward(
      [candidate],
      categorySlug,
      monthlyAmount,
    );
    if (!candidateReward) continue;

    const currentReward = bestReward(roster, categorySlug, monthlyAmount);
    const improvement =
      candidateReward.amount.value - (currentReward?.amount.value ?? 0);
    if (improvement <= 0) continue;

    incrementalRewardsValue += improvement;
    suggestedCategories.push({
      categorySlug,
      categoryName,
      currentCardName: currentReward?.card.cardName ?? null,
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
      const match = bestReward(roster, item.categorySlug, item.monthlyAmount);
      if (!match) {
        return {
          categoryName: item.categoryName,
          categorySlug: item.categorySlug,
          monthlyAmount: item.monthlyAmount,
          cardId: null,
          cardName: 'No roster card has a matching reward',
          rewardType: null,
          earningDetail: null,
          annualRewardValue: 0,
          cashbackValue: 0,
          pointsEarned: 0,
          pointsValue: 0,
        };
      }

      const isCashback = match.card.rewardType === 'cashback';
      const cashbackValue = isCashback ? match.amount.value : 0;
      const pointsValue = isCashback ? 0 : match.amount.value;
      return {
        categoryName: item.categoryName,
        categorySlug: item.categorySlug,
        monthlyAmount: item.monthlyAmount,
        cardId: match.card.cardId,
        cardName: match.card.cardName,
        rewardType: match.card.rewardType,
        earningDetail: earningDetail(match.card, match.reward),
        annualRewardValue: match.amount.value,
        cashbackValue,
        pointsEarned: isCashback ? 0 : match.amount.units,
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
