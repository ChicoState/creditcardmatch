import { redirect } from 'next/navigation';

import { getCatalogData } from '../data/catalog';
import { createAuthServerClient } from '../auth/server';
import { selectVisibleCatalogCards } from '../catalog/visibility';
import type { CatalogCard, RewardCategoryRow } from '../catalog/types';
import type { AccountDashboardData } from './types';
import { isLegacySurveySubmission, isSurveySubmission } from '../config/survey';
import type { SavedSurveyState } from './types';

function savedSurveyState(
  data: { survey_answers: unknown; survey_saved_at: string | null } | null,
): SavedSurveyState | null {
  if (!data) return null;
  if (isSurveySubmission(data.survey_answers)) {
    return { answers: data.survey_answers, savedAt: data.survey_saved_at };
  }
  return isLegacySurveySubmission(data.survey_answers)
    ? { outdated: true, savedAt: data.survey_saved_at }
    : null;
}

interface SavedSpendRow {
  category_id: number | string;
  monthly_amount: number | string;
}

export async function getAuthenticatedUser(nextPath = '/account') {
  const { data, error } = await (await createAuthServerClient()).auth.getUser();
  if (error || !data.user) redirect(`/login?next=${nextPath}`);
  return data.user;
}

export async function getAccountDashboardData(): Promise<AccountDashboardData> {
  const user = await getAuthenticatedUser();
  const auth = await createAuthServerClient();

  const [currentCards, spendResult, catalog] = await Promise.all([
    getCurrentCardsPageData(user, auth),
    auth
      .from('user_category_spend')
      .select('category_id, monthly_amount')
      .eq('user_id', user.id),
    getCatalogData(),
  ]);

  if (spendResult.error)
    throw new Error('Unable to load your saved spending answers.');

  return {
    ...currentCards,
    spend: mergeAccountSpend(
      (spendResult.data ?? []) as SavedSpendRow[],
      catalog.rewardCategories,
    ),
  };
}

export function mergeAccountSpend(
  rows: SavedSpendRow[],
  categories: RewardCategoryRow[],
) {
  const savedByCategory = new Map(
    rows.map((row) => [Number(row.category_id), Number(row.monthly_amount)]),
  );

  return [...categories]
    .sort((left, right) => left.display_order - right.display_order)
    .map((category) => ({
      categorySlug: category.slug,
      categoryName: category.category_name,
      monthlyAmount: savedByCategory.get(category.category_id) ?? 0,
    }));
}

async function readSavedSurveyAnswers(
  auth: Awaited<ReturnType<typeof createAuthServerClient>>,
  userId: string,
): Promise<SavedSurveyState | null> {
  const { data, error } = await auth
    .from('user_preferences')
    .select('survey_answers, survey_saved_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    // Saved answers enhance these pages; a failed read must not block access.
    console.warn(
      'Saved survey answers unavailable; continuing without preloaded answers.',
      {
        code: error.code,
      },
    );
    return null;
  }
  return savedSurveyState(data);
}

export async function getSavedSurveyAnswers(): Promise<SavedSurveyState | null> {
  const user = await getAuthenticatedUser('/survey');
  return readSavedSurveyAnswers(await createAuthServerClient(), user.id);
}

export async function getOptionalSavedSurveyAnswers(): Promise<SavedSurveyState | null> {
  const auth = await createAuthServerClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) return null;

  return readSavedSurveyAnswers(auth, data.user.id);
}

export async function getCurrentCardIds(): Promise<number[]> {
  let auth: Awaited<ReturnType<typeof createAuthServerClient>>;
  try {
    auth = await createAuthServerClient();
  } catch {
    // Public results can render when no request-scoped auth context exists.
    return [];
  }
  const {
    data: { user },
    error: userError,
  } = await auth.auth.getUser();

  if (userError) return [];
  if (!user) return [];

  const { data, error } = await auth
    .from('user_card_roster')
    .select('card_id')
    .eq('user_id', user.id);

  if (error) throw new Error('Unable to load your current cards.');
  return (data ?? []).map((row) => Number(row.card_id));
}

export async function getCurrentCardsPageData(
  user?: Awaited<ReturnType<typeof getAuthenticatedUser>>,
  auth?: Awaited<ReturnType<typeof createAuthServerClient>>,
): Promise<Omit<AccountDashboardData, 'spend'>> {
  const authenticatedUser =
    user ?? (await getAuthenticatedUser('/account/current-cards'));
  const client = auth ?? (await createAuthServerClient());
  const [rosterResult, catalog] = await Promise.all([
    client
      .from('user_card_roster')
      .select('card_id')
      .eq('user_id', authenticatedUser.id),
    getCatalogData(),
  ]);

  if (rosterResult.error) throw new Error('Unable to load your card roster.');

  const visibleCards = selectVisibleCatalogCards(catalog);
  const rosterIds = new Set(
    (rosterResult.data ?? []).map((row) => Number(row.card_id)),
  );

  return {
    userId: authenticatedUser.id,
    username:
      typeof authenticatedUser.user_metadata?.username === 'string'
        ? authenticatedUser.user_metadata.username
        : 'Username unavailable',
    roster: visibleCards.filter((card) => rosterIds.has(card.cardId)),
    availableCards: visibleCards,
    rewardCategories: catalog.rewardCategories,
  };
}

export function availableRosterCards(
  cards: CatalogCard[],
  roster: CatalogCard[],
): CatalogCard[] {
  const rosterIds = new Set(roster.map((card) => card.cardId));
  return cards.filter((card) => !rosterIds.has(card.cardId));
}
