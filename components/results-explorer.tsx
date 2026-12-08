'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useSyncExternalStore } from 'react';

import {
  filterCards,
  filterCurrentCards,
  searchCards,
} from '../lib/catalog/filter-cards';
import {
  cardsWithCategoryOverlap,
  getCardMatch,
  rankCards,
} from '../lib/catalog/rank-cards';
import type { CatalogCard, FilterRow } from '../lib/catalog/types';
import {
  clearSurveyAnswers,
  hasOutdatedSurveyAnswers,
  loadSurveyAnswers,
  SURVEY_STORAGE_KEY,
} from '../lib/storage/survey-storage';
import {
  addFilterSlug,
  buildResultsHref,
  removeFilterSlug,
  type ResultsMode,
} from '../lib/results/query-string';
import { ComparisonCart } from './comparison-cart';
import { CatalogCardView, type SavedCardKind } from './catalog-card';
import { ResultsFilterControls } from './results-filter-controls';
import { SurveyAnswerSummary } from './survey-answer-summary';
import type { SurveySubmission } from '../lib/config/survey';

interface ResultsExplorerProps {
  activeFilters: string[];
  cards: CatalogCard[];
  filters: FilterRow[];
  mode?: ResultsMode;
  missingFilterSlugs?: string[];
  bookmarkedCardIds?: number[];
  currentCardIds?: number[] | null;
  includeCurrentCards?: boolean;
  isAuthenticated?: boolean;
  savedSurveyAnswers?: SurveySubmission | null;
  savedNotice?: boolean;
}

const savedCardMessages = {
  bookmark: {
    title: 'Card bookmarked',
    link: 'View bookmarks',
    href: '/bookmarks',
  },
  owned: {
    title: 'Added to owned cards',
    link: 'View owned cards',
    href: '/account/current-cards',
  },
} as const;

function subscribeToSurveyStorage() {
  return () => {};
}

function getBrowserSurveyStorageValue(): string | null {
  try {
    return window.localStorage.getItem(SURVEY_STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSurveyStorageValue(): null {
  return null;
}

export function ResultsExplorer({
  activeFilters,
  cards,
  filters,
  mode = 'browse',
  missingFilterSlugs = [],
  bookmarkedCardIds = [],
  currentCardIds = null,
  includeCurrentCards = false,
  isAuthenticated = false,
  savedSurveyAnswers = null,
  savedNotice = false,
}: ResultsExplorerProps) {
  const router = useRouter();
  const surveyMode = mode === 'survey' || mode === 'saved';
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmation, setConfirmation] = useState<{
    kind: SavedCardKind;
    card: CatalogCard;
  } | null>(null);
  const confirmationMessage =
    confirmation && savedCardMessages[confirmation.kind];

  function confirmSavedCard(
    card: CatalogCard,
    kind: SavedCardKind,
    saved: boolean,
  ) {
    setConfirmation((current) => {
      if (saved) return { kind, card };
      return current?.kind === kind && current.card.cardId === card.cardId
        ? null
        : current;
    });
  }

  const storedSurveyAnswers = useSyncExternalStore(
    subscribeToSurveyStorage,
    getBrowserSurveyStorageValue,
    getServerSurveyStorageValue,
  );
  const browserSurveyAnswers = useMemo(
    () =>
      surveyMode && storedSurveyAnswers
        ? loadSurveyAnswers({
            getItem: () => storedSurveyAnswers,
            setItem: () => {},
            removeItem: () => {},
          })
        : null,
    [storedSurveyAnswers, surveyMode],
  );
  const browserSurveyOutdated = useMemo(
    () =>
      surveyMode &&
      !browserSurveyAnswers &&
      hasOutdatedSurveyAnswers({
        getItem: () => storedSurveyAnswers,
        setItem: () => {},
        removeItem: () => {},
      }),
    [browserSurveyAnswers, storedSurveyAnswers, surveyMode],
  );
  const surveyAnswers =
    mode === 'saved' ? savedSurveyAnswers : browserSurveyAnswers;
  const filterBySlug = useMemo(
    () => new Map(filters.map((filter) => [filter.slug, filter])),
    [filters],
  );
  const { annualFeeFallbackCards, searchedCards } = useMemo(() => {
    const filteredCards = filterCards(cards, activeFilters);
    const annualFeeFallback =
      surveyMode &&
      activeFilters.includes('no-annual-fee') &&
      filteredCards.length === 0
        ? filterCards(
            cards,
            activeFilters.filter(
              (filterSlug) => filterSlug !== 'no-annual-fee',
            ),
          )
        : [];
    const cardsToSearch =
      annualFeeFallback.length > 0 ? annualFeeFallback : filteredCards;

    return {
      annualFeeFallbackCards: annualFeeFallback,
      searchedCards: searchCards(cardsToSearch, searchTerm),
    };
  }, [activeFilters, cards, searchTerm, surveyMode]);
  const categoryMatchedCards = useMemo(
    () =>
      surveyMode && surveyAnswers
        ? cardsWithCategoryOverlap(searchedCards, surveyAnswers)
        : searchedCards,
    [searchedCards, surveyAnswers, surveyMode],
  );
  const showingBroaderAnnualFeeOptions =
    surveyMode && annualFeeFallbackCards.length > 0 && searchedCards.length > 0;
  const showingBroaderCategoryOptions =
    surveyMode &&
    surveyAnswers !== null &&
    categoryMatchedCards.length === 0 &&
    searchedCards.length > 0;
  const showingBroaderOptions =
    showingBroaderAnnualFeeOptions || showingBroaderCategoryOptions;
  const categoryInfluenceMessage = surveyAnswers
    ? surveyAnswers.priority_category_slugs.length === 0
      ? 'No spending categories were selected.'
      : showingBroaderCategoryOptions
        ? 'No matching category rewards were found.'
        : 'Selected spending categories influenced this ranking.'
    : null;
  const rankedCards = useMemo(() => {
    const cardsToRank =
      categoryMatchedCards.length > 0 ? categoryMatchedCards : searchedCards;
    return rankCards(cardsToRank, {
      activeFilters,
      surveyAnswers,
    });
  }, [activeFilters, categoryMatchedCards, searchedCards, surveyAnswers]);
  const currentCardIdSet = useMemo(
    () => (isAuthenticated && currentCardIds ? new Set(currentCardIds) : null),
    [currentCardIds, isAuthenticated],
  );
  const displayedCards = filterCurrentCards(
    rankedCards,
    currentCardIdSet,
    includeCurrentCards,
  );
  const allMatchesAreCurrentCards =
    rankedCards.length > 0 && displayedCards.length === 0;

  function navigateToFilters(nextFilters: string[]) {
    router.push(buildResultsHref(nextFilters, mode, includeCurrentCards), {
      scroll: false,
    });
  }

  function toggleCurrentCards() {
    const href = buildResultsHref(activeFilters, mode, !includeCurrentCards);
    const savedQuery = savedNotice
      ? `${href.includes('?') ? '&' : '?'}saved=1`
      : '';
    router.push(href + savedQuery, { scroll: false });
  }

  function clearSurveyData() {
    clearSurveyAnswers();
    router.push('/results');
  }

  return (
    <>
      {missingFilterSlugs.length > 0 && (
        <p className="development-warning" role="status">
          Your local database is missing filter(s):{' '}
          {missingFilterSlugs.join(', ')}. Run{' '}
          <code>npm run supabase:reset</code>.
        </p>
      )}
      {savedNotice && (
        <p className="saved-results-notice" role="status">
          Your survey answers have been saved. These recommendations use your
          saved answers and the current card catalog.
        </p>
      )}
      {browserSurveyOutdated && (
        <p className="saved-results-notice" role="status">
          Your saved survey uses an older version and is unavailable for current
          recommendations. <Link href="/survey">Start a new survey</Link>.
        </p>
      )}
      <ComparisonCart cards={cards} />

      {surveyMode && (
        <section
          aria-labelledby="results-explanation-heading"
          className="results-explanation"
        >
          <p className="eyebrow">Your results</p>
          <h2 id="results-explanation-heading">
            Cards ranked by how well they fit your answers
          </h2>
          <details className="results-guide">
            <summary>How to read your results</summary>
            <div className="results-guide-content">
              <p>
                Cards are listed from the strongest overall fit to the weakest
                available fit. We compare your spending categories, reward fit,
                credit range, annual-fee preference, and primary goal.
              </p>
              {categoryInfluenceMessage && (
                <p className="category-influence-summary">
                  {categoryInfluenceMessage}
                </p>
              )}
              {showingBroaderAnnualFeeOptions && (
                <p className="category-influence-summary">
                  No cards matched your annual-fee preference, so broader
                  options are shown while other filters remain active.
                </p>
              )}
              <dl className="match-legend">
                <div>
                  <dt>
                    <span className="match-label match-label-best-match">
                      Best match
                    </span>
                  </dt>
                  <dd>Strong fit across your answers.</dd>
                </div>
                <div>
                  <dt>
                    <span className="match-label match-label-okay">Okay</span>
                  </dt>
                  <dd>Some fit, with tradeoffs to review.</dd>
                </div>
                <div>
                  <dt>
                    <span className="match-label match-label-review-fit">
                      Review fit
                    </span>
                  </dt>
                  <dd>Some alignment, but not enough for an Okay rating.</dd>
                </div>
                <div>
                  <dt>
                    <span className="match-label match-label-broader-option">
                      Broader option
                    </span>
                  </dt>
                  <dd>
                    No direct category match; shown so you still have cards to
                    compare.
                  </dd>
                </div>
              </dl>
            </div>
          </details>
          {surveyAnswers && <SurveyAnswerSummary answers={surveyAnswers} />}
          <button
            className="secondary-action"
            onClick={clearSurveyData}
            type="button"
          >
            Clear survey answers
          </button>
        </section>
      )}

      {showingBroaderOptions && (
        <p className="broader-results-notice" role="status">
          We could not find a card that directly rewards your selected
          categories. These broader options are shown so you still have cards to
          compare.
        </p>
      )}

      <div className="results-toolbar">
        <label className="search-control">
          <span aria-hidden="true">⌕</span>
          <span className="visually-hidden">Search cards</span>
          <input
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by card or issuer"
            type="search"
            value={searchTerm}
          />
        </label>
        {currentCardIdSet && (
          <button
            aria-pressed={includeCurrentCards}
            className="secondary-action results-ownership-toggle"
            onClick={toggleCurrentCards}
            type="button"
          >
            Show Owned Cards
          </button>
        )}
        <ResultsFilterControls
          activeFilters={activeFilters}
          filters={filters}
          onAddFilter={(filterSlug) =>
            navigateToFilters(addFilterSlug(activeFilters, filterSlug))
          }
          onRemoveFilter={(filterSlug) =>
            navigateToFilters(removeFilterSlug(activeFilters, filterSlug))
          }
        />
      </div>

      <p aria-live="polite" className="result-count">
        {displayedCards.length}{' '}
        {displayedCards.length === 1 ? 'match' : 'matches'}
      </p>

      {displayedCards.length === 0 ? (
        <section className="empty-state" role="status">
          <p className="eyebrow">
            {allMatchesAreCurrentCards
              ? 'Owned matches hidden'
              : 'No matches yet'}
          </p>
          <h2>
            {allMatchesAreCurrentCards
              ? surveyMode
                ? 'No new cards to recommend yet'
                : 'All matching cards are owned'
              : surveyMode
                ? 'No cards match all of these choices yet'
                : 'Try removing a filter or changing your search.'}
          </h2>
          {allMatchesAreCurrentCards ? (
            <p>
              All matching cards are already in your Owned Cards list. Turn on
              Show Owned Cards to see them.{' '}
              <Link className="text-link" href="/account/current-cards">
                Manage your owned cards
              </Link>
              .
            </p>
          ) : (
            <p>
              {surveyMode
                ? 'Try removing a filter or changing your search to see more cards.'
                : 'The catalog has no active card matching every current choice.'}
            </p>
          )}
        </section>
      ) : (
        <div className="results-grid" id="cards">
          {displayedCards.map((card) => {
            const cardMatch = getCardMatch(card, {
              activeFilters,
              surveyAnswers,
            });
            const matchedLabels = activeFilters
              .filter((filterSlug) => card.filterSlugs.includes(filterSlug))
              .map(
                (filterSlug) =>
                  filterBySlug.get(filterSlug)?.label ?? filterSlug,
              );

            return (
              <CatalogCardView
                card={card}
                cardMatch={cardMatch}
                initialBookmarked={bookmarkedCardIds.includes(card.cardId)}
                isAuthenticated={isAuthenticated}
                key={card.cardId}
                matchedLabels={matchedLabels}
                isOwned={currentCardIdSet?.has(card.cardId)}
                onSavedCardChange={(kind, saved) =>
                  confirmSavedCard(card, kind, saved)
                }
                showingBroaderOptions={showingBroaderOptions}
                surveyMode={surveyMode}
              />
            );
          })}
        </div>
      )}
      <div aria-atomic="true" aria-live="polite" className="visually-hidden">
        {confirmation && confirmationMessage
          ? `${confirmationMessage.title}. ${confirmation.card.cardName}.`
          : ''}
      </div>
      {confirmation && confirmationMessage && (
        <div className="catalog-confirmation">
          <div
            aria-hidden="true"
            className="catalog-confirmation-icon"
            data-kind={confirmation.kind}
          >
            {confirmation.kind === 'owned' && <span>✓</span>}
          </div>
          <div className="catalog-confirmation-copy">
            <strong>{confirmationMessage.title}</strong>
            <p>{confirmation.card.cardName}</p>
            <Link className="text-link" href={confirmationMessage.href}>
              {confirmationMessage.link} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <button
            aria-label="Dismiss card confirmation"
            className="catalog-confirmation-dismiss"
            onClick={() => setConfirmation(null)}
            type="button"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}
    </>
  );
}
