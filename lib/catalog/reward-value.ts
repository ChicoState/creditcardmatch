import type { CardRewardCategory, CatalogCard, RewardCapPeriod } from './types';

const PERIODS_PER_YEAR: Record<RewardCapPeriod, number> = {
  month: 12,
  quarter: 4,
  year: 1,
};

export function calculateAnnualReward(
  card: CatalogCard,
  reward: CardRewardCategory,
  monthlyAmount: number,
  fallbackRateAfterCap: number,
) {
  const annualSpend = monthlyAmount * 12;
  const annualCap =
    reward.spendCap !== null && reward.capPeriod !== null
      ? reward.spendCap * PERIODS_PER_YEAR[reward.capPeriod]
      : annualSpend;
  const spendAboveCap = Math.max(
    Math.round((annualSpend - annualCap) * 100) / 100,
    0,
  );
  const spendAtRewardRate = annualSpend - spendAboveCap;
  const afterCapRate = reward.rateAfterCap ?? fallbackRateAfterCap;
  const units =
    spendAtRewardRate * reward.rewardRate + spendAboveCap * afterCapRate;
  const centsPerUnit =
    card.rewardType === 'cashback' ? 1 : (card.pointValueCents ?? 0);

  return { units, value: (units * centsPerUnit) / 100, spendAboveCap };
}
