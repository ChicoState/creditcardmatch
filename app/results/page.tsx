import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ResultsExplorer } from '../../components/results-explorer';
import { selectVisibleCatalogCards } from '../../lib/catalog/visibility';
import { SURVEY_FILTER_SLUGS } from '../../lib/config/survey';
import { getCatalogData } from '../../lib/data/catalog';
import { findMissingFilterSlugs } from '../../lib/results/missing-filters';
import { getBookmarkedCardIds } from '../../lib/bookmarks/data';
import { getCurrentHeaderAccount } from '../../lib/auth/server';
import {
  getCurrentCardIds,
  getSavedSurveyAnswers,
} from '../../lib/account/data';
import {
  parseFilterSlugs,
  parseIncludeCurrentCards,
  parseResultsMode,
} from '../../lib/results/query-string';

// This catalog filter derives its membership from the card's reward type.
const POINTS_FILTER = {
  filter_id: -1,
  slug: 'points-and-miles',
  label: 'Points & Miles',
  description: 'Cards that earn points or miles.',
};

interface ResultsPageProps {
  searchParams: Promise<{
    filters?: string | string[];
    'include-current-cards'?: string;
    mode?: string;
    saved?: string;
  }>;
}

export const dynamic = 'force-dynamic';

export default async function ResultsPage({ searchParams }: ResultsPageProps) {
  const {
    filters: filterQuery,
    'include-current-cards': includeCurrentCardsQuery,
    mode: modeQuery,
    saved: savedQuery,
  } = await searchParams;
  const mode = parseResultsMode(modeQuery);
  const includeCurrentCards = parseIncludeCurrentCards(
    includeCurrentCardsQuery,
  );
  const [catalog, bookmarkedCardIds, account, currentCardIds] =
    await Promise.all([
      getCatalogData(),
      getBookmarkedCardIds(),
      getCurrentHeaderAccount(),
      getCurrentCardIds().catch(() => null),
    ]);
  const activeFilters = parseFilterSlugs(filterQuery);
  const savedSurvey = mode === 'saved' ? await getSavedSurveyAnswers() : null;
  if (mode === 'saved' && (!savedSurvey || !('answers' in savedSurvey)))
    redirect('/account');
  const savedFilters =
    savedSurvey && 'answers' in savedSurvey
      ? savedSurvey.answers.card_filter_preferences.map(
          ({ filter_slug }) => filter_slug,
        )
      : activeFilters;
  const filters = [...catalog.filters, POINTS_FILTER];
  const cards = selectVisibleCatalogCards(catalog).map((card) =>
    card.rewardType === 'points' || card.rewardType === 'miles'
      ? { ...card, filterSlugs: [...card.filterSlugs, POINTS_FILTER.slug] }
      : card,
  );
  const missingFilterSlugs =
    process.env.NODE_ENV === 'production'
      ? []
      : findMissingFilterSlugs(
          [...SURVEY_FILTER_SLUGS, ...savedFilters],
          filters,
        );

  return (
    <main className="page-shell results-page">
      <header className="page-intro results-intro">
        <h1>{mode === 'browse' ? 'Card Catalog' : 'Our Recommendations'}</h1>
        <p>
          All active filters combine with AND. Search narrows the matching cards
          further.
        </p>
        <div className="results-links">
          <Link className="text-link" href="/learn">
            Learn credit card basics
          </Link>
          <Link className="text-link" href="/legal">
            Read the legal page
          </Link>
        </div>
      </header>
      <ResultsExplorer
        activeFilters={savedFilters}
        cards={cards}
        filters={filters}
        mode={mode}
        missingFilterSlugs={missingFilterSlugs}
        bookmarkedCardIds={bookmarkedCardIds}
        currentCardIds={account ? currentCardIds : null}
        includeCurrentCards={includeCurrentCards}
        isAuthenticated={Boolean(account)}
        savedSurveyAnswers={
          savedSurvey && 'answers' in savedSurvey ? savedSurvey.answers : null
        }
        savedNotice={savedQuery === '1'}
      />
      {mode === 'browse' && (
        <p className="catalog-request-link">
          <Link className="text-link" href="/account/card-requests">
            Missing a card? Suggest one for our catalog.
          </Link>
        </p>
      )}
    </main>
  );
}
