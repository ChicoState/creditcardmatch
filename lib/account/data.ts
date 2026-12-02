import { redirect } from 'next/navigation';

import { getCatalogData } from '../data/catalog';
import { createAuthServerClient } from '../auth/server';
import { selectVisibleCatalogCards } from '../catalog/visibility';
import type { CatalogCard } from '../catalog/types';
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

export async function getAuthenticatedUser(nextPath = '/account') {
  const { data, error } = await (await createAuthServerClient()).auth.getUser();
  if (error || !data.user) redirect(`/login?next=${nextPath}`);
  return data.user;
}

export async function getAccountDashboardData(): Promise<AccountDashboardData> {
  const user = await getAuthenticatedUser();
  const auth = await createAuthServerClient();

  const [currentCards, spendResult, savedSurveyResult, catalog] =
    await Promise.all([
      getCurrentCardsPageData(user, auth),
      auth
        .from('user_category_spend')
        .select('category_id, monthly_amount')
        .eq('user_id', user.id),
      auth
        .from('user_preferences')
        .select('survey_answers, survey_saved_at')
        .eq('user_id', user.id)
        .maybeSingle(),
      getCatalogData(),
    ]);

  if (spendResult.error)
    throw new Error('Unable to load your saved spending answers.');
  if (savedSurveyResult.error)
    throw new Error('Unable to load your saved survey answers.');

  const categoryById = new Map(
    catalog.rewardCategories.map((category) => [
      category.category_id,
      category.category_name,
    ]),
  );
  const spend = (spendResult.data ?? [])
    .flatMap((row) => {
      const categoryName = categoryById.get(Number(row.category_id));
      return categoryName
        ? [
            {
              categoryName,
              monthlyAmount: Number(row.monthly_amount),
            },
          ]
        : [];
    })
    .sort((left, right) => right.monthlyAmount - left.monthlyAmount);

  return {
    ...currentCards,
    spend,
    savedSurvey: savedSurveyState(savedSurveyResult.data),
  };
}

export async function getSavedSurveyAnswers(): Promise<SavedSurveyState | null> {
  const user = await getAuthenticatedUser('/survey');
  const auth = await createAuthServerClient();
  const { data, error } = await auth
    .from('user_preferences')
    .select('survey_answers, survey_saved_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw new Error('Unable to load your saved survey answers.');
  return savedSurveyState(data);
}

export async function getOptionalSavedSurveyAnswers(): Promise<SavedSurveyState | null> {
  const auth = await createAuthServerClient();
  const { data } = await auth.auth.getUser();
  if (!data.user) return null;

  const { data: saved, error } = await auth
    .from('user_preferences')
    .select('survey_answers, survey_saved_at')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (error) throw new Error('Unable to load your saved survey answers.');
  return savedSurveyState(saved);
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
): Promise<Omit<AccountDashboardData, 'spend' | 'savedSurvey'>> {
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
