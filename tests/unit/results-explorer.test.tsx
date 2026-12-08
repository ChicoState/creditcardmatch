import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
const { addCardAction, removeCardAction } = vi.hoisted(() => ({
  addCardAction: vi.fn(),
  removeCardAction: vi.fn(),
}));

vi.mock('../../lib/account/actions', () => ({
  addCardAction,
  removeCardAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
}));

import { ResultsExplorer } from '../../components/results-explorer';
import { ComparisonProvider } from '../../components/comparison-provider';
import type { SurveySubmission } from '../../lib/config/survey';
import { selectVisibleCatalogCards } from '../../lib/catalog/visibility';
import {
  clearSurveyAnswers,
  saveSurveyAnswers,
} from '../../lib/storage/survey-storage';
import { catalogFixture } from '../fixtures/catalog';

afterEach(() => {
  navigation.push.mockReset();
  navigation.refresh.mockReset();
  addCardAction.mockReset();
  removeCardAction.mockReset();
  clearSurveyAnswers();
  cleanup();
});

describe('ResultsExplorer card details', () => {
  it('keeps PNG artwork and its N/A fallback when a card has no network', () => {
    const card = {
      ...selectVisibleCatalogCards(catalogFixture)[0],
      network: null,
    };
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={[card]}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    const heading = screen.getByRole('heading', { name: card.cardName });
    expect(heading.closest('article')).toHaveAttribute(
      'id',
      `card-${card.cardId}`,
    );
    expect(
      heading.closest('article')?.querySelector('.catalog-card-anchor'),
    ).toHaveAttribute('id', `card-${card.slug}`);
    const image = screen.getByRole('img', {
      name: `${card.cardName} card artwork`,
    });
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(
      screen.queryByText('Network', { exact: true }),
    ).not.toBeInTheDocument();
    expect(
      heading.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.error(image);
    expect(
      screen.getByRole('img', {
        name: `Artwork unavailable for ${card.cardName}`,
      }),
    ).toHaveTextContent('N/A');
  });

  const surveyAnswers: SurveySubmission = {
    accepts_annual_fee: false,
    card_filter_preferences: [],
    category_monthly_spend: [],
    credit_score_band: 'no_history',
    extra_benefit_slugs: [],
    income_range: 'under_40000',
    primary_goal: 'building_credit',
    priority_category_slugs: [],
    user_filter_preferences: [],
    user_preferences: {
      accepts_annual_fee: false,
      wants_travel_rewards: false,
    },
  };

  it('shows saved state for authenticated bookmarked cards', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
        bookmarkedCardIds={[catalogFixture.creditCards[0].card_id]}
        isAuthenticated
      />,
      { wrapper: ComparisonProvider },
    );

    expect(
      screen.getByRole('button', {
        name: 'Remove Harbor Starter Card from bookmarks',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([
    {
      owned: false,
      action: addCardAction,
      label: 'Not Owned: add',
      direction: 'to',
    },
    {
      owned: true,
      action: removeCardAction,
      label: 'Owned Card: remove',
      direction: 'from',
    },
  ])(
    'updates ownership from the card when owned is $owned',
    async ({ owned, action, label, direction }) => {
      action.mockResolvedValue(owned ? undefined : true);
      const [card] = selectVisibleCatalogCards(catalogFixture);
      render(
        <ResultsExplorer
          activeFilters={[]}
          cards={[card]}
          currentCardIds={owned ? [card.cardId] : []}
          filters={catalogFixture.filters}
          includeCurrentCards={owned}
          isAuthenticated
        />,
        { wrapper: ComparisonProvider },
      );

      fireEvent.click(
        screen.getByRole('button', {
          name: `${label} ${card.cardName} ${direction} Owned Cards`,
        }),
      );

      await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
      if (!owned) {
        expect(screen.getByText('Added to owned cards')).toBeVisible();
        expect(
          screen.getByRole('link', { name: 'View owned cards' }),
        ).toHaveAttribute('href', '/account/current-cards');
      }
      expect(action).toHaveBeenCalledOnce();
      expect(action.mock.calls[0][0].get('card_id')).toBe(String(card.cardId));
    },
  );

  it.each(['browse', 'survey', 'saved'] as const)(
    'toggles owned matches in %s results and labels each card',
    (mode) => {
      saveSurveyAnswers(surveyAnswers);
      const [ownedCard, bookmarkedCard] = catalogFixture.creditCards;
      const results = (includeCurrentCards = false) => (
        <ResultsExplorer
          activeFilters={['cashback']}
          bookmarkedCardIds={[bookmarkedCard.card_id]}
          cards={selectVisibleCatalogCards(catalogFixture)}
          currentCardIds={[ownedCard.card_id]}
          filters={catalogFixture.filters}
          includeCurrentCards={includeCurrentCards}
          isAuthenticated
          mode={mode}
          savedSurveyAnswers={surveyAnswers}
        />
      );
      const { rerender } = render(results(), { wrapper: ComparisonProvider });
      const modeQuery = mode === 'browse' ? '' : `mode=${mode}&`;

      const toggle = screen.getByRole('button', { name: 'Show Owned Cards' });
      const ownedHeading = { name: 'Harbor Starter Card' };
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
      expect(
        screen.queryByRole('heading', ownedHeading),
      ).not.toBeInTheDocument();
      const unownedCard = screen
        .getByRole('heading', { name: 'Aurora Everyday Card' })
        .closest('article')!;
      expect(
        within(unownedCard).getByText('Not Owned', { exact: true }),
      ).toBeVisible();
      expect(
        within(unownedCard).getByRole('button', {
          name: 'Remove Aurora Everyday Card from bookmarks',
        }),
      ).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(toggle);
      expect(navigation.push).toHaveBeenLastCalledWith(
        `/results?${modeQuery}include-current-cards=1&filters=cashback`,
        { scroll: false },
      );
      rerender(results(true));
      expect(toggle).toHaveAttribute('aria-pressed', 'true');
      const ownedResult = screen
        .getByRole('heading', ownedHeading)
        .closest('article')!;
      expect(
        within(ownedResult).getByText('Owned Card', { exact: true }),
      ).toBeVisible();
      expect(unownedCard).toBeVisible();

      const search = screen.getByRole('searchbox', { name: 'Search cards' });
      fireEvent.change(search, { target: { value: 'Aurora' } });
      expect(
        screen.queryByRole('heading', ownedHeading),
      ).not.toBeInTheDocument();
      expect(toggle).toHaveAttribute('aria-pressed', 'true');
      fireEvent.change(search, { target: { value: '' } });
      expect(screen.getByRole('heading', ownedHeading)).toBeVisible();

      fireEvent.click(toggle);
      expect(navigation.push).toHaveBeenLastCalledWith(
        `/results?${modeQuery}filters=cashback`,
        { scroll: false },
      );
      rerender(results());
      expect(
        screen.queryByRole('heading', ownedHeading),
      ).not.toBeInTheDocument();
    },
  );

  it.each([false, true])(
    'keeps results usable without ownership data (signed in: %s)',
    (isAuthenticated) => {
      render(
        <ResultsExplorer
          activeFilters={[]}
          cards={selectVisibleCatalogCards(catalogFixture)}
          filters={catalogFixture.filters}
          isAuthenticated={isAuthenticated}
        />,
        { wrapper: ComparisonProvider },
      );

      expect(
        screen.getByRole('heading', { name: 'Harbor Starter Card' }),
      ).toBeVisible();
      expect(
        screen.queryByRole('button', { name: 'Show Owned Cards' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText('Not Owned', { exact: true }),
      ).not.toBeInTheDocument();
    },
  );

  it('explains when every survey recommendation is already a current card', async () => {
    saveSurveyAnswers(surveyAnswers);

    const results = (includeCurrentCards = false) => (
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        currentCardIds={catalogFixture.creditCards.map((card) => card.card_id)}
        filters={catalogFixture.filters}
        includeCurrentCards={includeCurrentCards}
        isAuthenticated
        mode="survey"
      />
    );
    const { rerender } = render(results(), { wrapper: ComparisonProvider });

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: 'No new cards to recommend yet',
        }),
      ).toBeVisible();
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'All matching cards are already in your Owned Cards list. Turn on Show Owned Cards to see them.',
    );
    expect(
      screen.getByRole('link', { name: 'Manage your owned cards' }),
    ).toHaveAttribute('href', '/account/current-cards');
    fireEvent.click(screen.getByRole('button', { name: 'Show Owned Cards' }));
    rerender(results(true));
    expect(
      screen.getAllByText('Owned Card', { exact: true }).length,
    ).toBeGreaterThan(0);
  });

  it('shows a secure issuer apply link with an accessible new-tab name', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    const link = screen.getByRole('link', {
      name: "Apply for Harbor Starter Card on Fictional Harbor Bank's site (opens in a new tab)",
    });
    expect(link).toHaveAttribute('href', 'https://harbor.example/apply');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('hides apply links when the catalog does not provide a URL', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards({
          ...catalogFixture,
          creditCards: catalogFixture.creditCards.map((card) => ({
            ...card,
            apply_url: null,
          })),
        })}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    expect(
      screen.queryByRole('link', { name: /Apply for/ }),
    ).not.toBeInTheDocument();
  });

  it('does not render non-HTTPS apply URLs', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={[
          {
            ...selectVisibleCatalogCards(catalogFixture)[0],
            applyUrl: 'http://harbor.example/apply',
          },
        ]}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    expect(
      screen.queryByRole('link', { name: /Apply for/ }),
    ).not.toBeInTheDocument();
  });

  it('shows confirmed fees, secured deposit, and no-rewards status compactly', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    const card = screen
      .getByRole('heading', { name: 'Harbor Starter Card' })
      .closest('article');
    expect(card).not.toBeNull();
    expect(card).toHaveAttribute('id', 'card-10');
    const slugAnchor = document.getElementById('card-harbor-starter-card');
    expect(slugAnchor).not.toBeNull();
    expect(slugAnchor?.closest('article')).toBe(card);
    const details = within(card as HTMLElement);

    expect(details.getByText('$0 first year')).toBeVisible();
    expect(details.getByText('$25')).toBeVisible();
    expect(details.getByText('$5')).toBeVisible();
    expect(details.getByText('Secured · $49 minimum deposit')).toBeVisible();
    expect(details.getByText('No rewards')).toBeVisible();
    expect(details.getByText('Mastercard')).toBeVisible();
    expect(
      details.getByRole('img', { name: 'Harbor Starter Card card artwork' }),
    ).toBeVisible();
  });

  it('hides zero and unconfirmed one-time or monthly fees', () => {
    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
      />,
      { wrapper: ComparisonProvider },
    );

    const card = screen
      .getByRole('heading', { name: 'Aurora Everyday Card' })
      .closest('article');
    expect(card).not.toBeNull();
    const details = within(card as HTMLElement);

    expect(details.queryByText('One-time fee')).not.toBeInTheDocument();
    expect(details.queryByText('Monthly fee')).not.toBeInTheDocument();
    expect(details.queryByText(/^Secured/)).not.toBeInTheDocument();
    expect(details.queryByText('No rewards')).not.toBeInTheDocument();
  });

  it('loads saved answers and labels cards by their relative fit', async () => {
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'no_history',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'building_credit',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    };
    saveSurveyAnswers(surveyAnswers);

    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
        mode="survey"
      />,
      { wrapper: ComparisonProvider },
    );

    await waitFor(() => {
      expect(
        screen
          .getByRole('heading', { name: 'Harbor Starter Card' })
          .closest('article'),
      ).toHaveTextContent('Best match');
    });
    expect(
      screen
        .getByRole('heading', { name: 'Aurora Everyday Card' })
        .closest('article'),
    ).not.toHaveTextContent('Alternative');
  });

  it('explains survey ordering, badges, and broader fallback results', async () => {
    const surveyAnswers: SurveySubmission = {
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [
        { category_slug: 'dining', monthly_amount: 400 },
      ],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'cash_back',
      priority_category_slugs: ['dining'],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    };
    saveSurveyAnswers(surveyAnswers);

    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
        mode="survey"
      />,
      { wrapper: ComparisonProvider },
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: 'Cards ranked by how well they fit your answers',
        }),
      ).toBeVisible();
    });
    expect(
      screen.getByText(
        'We could not find a card that directly rewards your selected categories. These broader options are shown so you still have cards to compare.',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('Broader option').length).toBeGreaterThan(0);
    const readingGuide = screen
      .getByText('How to read your results')
      .closest('details');
    expect(readingGuide).not.toBeNull();
    expect(
      within(readingGuide as HTMLElement).getByText('Best match'),
    ).not.toBeVisible();
    fireEvent.click(screen.getByText('How to read your results'));
    expect(
      within(readingGuide as HTMLElement).getByText(
        'No matching category rewards were found.',
      ),
    ).toBeVisible();
    expect(
      within(readingGuide as HTMLElement).getByText('Best match'),
    ).toBeVisible();
    expect(
      within(readingGuide as HTMLElement).getByText('Best match'),
    ).toHaveClass('match-label-best-match');
    expect(within(readingGuide as HTMLElement).getByText('Okay')).toHaveClass(
      'match-label-okay',
    );
    expect(
      within(readingGuide as HTMLElement).getByText('Review fit'),
    ).toHaveClass('match-label-review-fit');
    expect(
      within(readingGuide as HTMLElement).getByText('Broader option'),
    ).toHaveClass('match-label-broader-option');

    const answersGuide = screen.getByText('Your answers').closest('details');
    expect(answersGuide).not.toBeNull();
    expect(
      within(answersGuide as HTMLElement).getByRole('heading', {
        name: 'Used for current matching',
      }),
    ).not.toBeVisible();
    fireEvent.click(screen.getByText('Your answers'));
    expect(
      within(answersGuide as HTMLElement).getByText(
        'Restaurants, takeout, and delivery · $400/month',
      ),
    ).toBeVisible();
    expect(
      within(answersGuide as HTMLElement).getByText('Good (670–739)'),
    ).toBeVisible();
    expect(
      within(answersGuide as HTMLElement).getByText('Cash back'),
    ).toBeVisible();
    expect(screen.queryByText('Control TBD')).not.toBeInTheDocument();
  });

  it('explains when survey filters leave no cards to recommend', async () => {
    saveSurveyAnswers({
      accepts_annual_fee: false,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'cash_back',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    });

    render(
      <ResultsExplorer
        activeFilters={['popular-cards', 'no-credit-history']}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
        mode="survey"
      />,
      { wrapper: ComparisonProvider },
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: 'No cards match all of these choices yet',
        }),
      ).toBeVisible();
    });
    expect(
      screen.getByText(
        'Try removing a filter or changing your search to see more cards.',
      ),
    ).toBeVisible();
  });

  it('relaxes only the annual-fee filter when it would leave no cards', async () => {
    const cards = selectVisibleCatalogCards(catalogFixture).map((card) => ({
      ...card,
      annualFee: card.cardId === 11 ? 95 : 0,
      filterSlugs: ['cashback'],
    }));
    const filters = [
      ...catalogFixture.filters,
      {
        filter_id: 4,
        slug: 'no-annual-fee',
        label: 'No Annual Fee',
        description: null,
      },
    ];
    saveSurveyAnswers({
      accepts_annual_fee: false,
      card_filter_preferences: [
        { filter_slug: 'no-annual-fee', preference: 'want' },
      ],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'cash_back',
      priority_category_slugs: [],
      user_filter_preferences: [
        { filter_slug: 'no-annual-fee', preference: 'want' },
      ],
      user_preferences: {
        accepts_annual_fee: false,
        wants_travel_rewards: false,
      },
    });

    render(
      <ResultsExplorer
        activeFilters={['cashback', 'no-annual-fee']}
        cards={cards}
        filters={filters}
        mode="survey"
      />,
      { wrapper: ComparisonProvider },
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Aurora Everyday Card' }),
      ).toBeVisible();
    });
    fireEvent.click(screen.getByText('How to read your results'));
    expect(
      screen.getByText(
        'No cards matched your annual-fee preference, so broader options are shown while other filters remain active.',
      ),
    ).toBeVisible();
    expect(screen.getAllByText('Broader option').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Annual fee: does not match your preference'),
    ).toBeVisible();
  });

  it('clears survey answers and returns to blank-slate browsing', async () => {
    saveSurveyAnswers({
      accepts_annual_fee: true,
      card_filter_preferences: [],
      category_monthly_spend: [],
      credit_score_band: 'good',
      extra_benefit_slugs: [],
      income_range: 'under_40000',
      primary_goal: 'cash_back',
      priority_category_slugs: [],
      user_filter_preferences: [],
      user_preferences: {
        accepts_annual_fee: true,
        wants_travel_rewards: false,
      },
    });

    render(
      <ResultsExplorer
        activeFilters={[]}
        cards={selectVisibleCatalogCards(catalogFixture)}
        filters={catalogFixture.filters}
        mode="survey"
      />,
      { wrapper: ComparisonProvider },
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Clear survey answers' }),
      ).toBeVisible();
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Clear survey answers' }),
    );

    expect(localStorage.getItem('ccm:survey:v2')).toBeNull();
    expect(navigation.push).toHaveBeenCalledWith('/results');
  });
});
