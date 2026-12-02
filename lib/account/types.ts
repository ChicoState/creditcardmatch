import type { CatalogCard, RewardCategoryRow } from '../catalog/types';
import type { SurveySubmission } from '../config/survey';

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
  savedSurvey: SavedSurveyState | null;
}

export interface SavedSurveyData {
  answers: SurveySubmission;
  savedAt: string | null;
}

export interface OutdatedSavedSurveyData {
  outdated: true;
  savedAt: string | null;
}

export type SavedSurveyState = SavedSurveyData | OutdatedSavedSurveyData;
