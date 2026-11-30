import type { CatalogCard, RewardCategoryRow } from '../catalog/types';

export interface AccountSpendSummary {
  categorySlug: string;
  categoryName: string;
  monthlyAmount: number;
}

export interface AccountDashboardData {
  userId: string;
  username: string;
  roster: CatalogCard[];
  availableCards: CatalogCard[];
  rewardCategories: RewardCategoryRow[];
  spend: AccountSpendSummary[];
}
