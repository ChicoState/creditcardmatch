'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { saveCategorySpendAction } from '../lib/account/actions';
import {
  calculateDashboardRewards,
  calculateIncrementalAnnualRewards,
} from '../lib/account/rewards';
import type { AccountSpendSummary } from '../lib/account/types';
import type { CatalogCard } from '../lib/catalog/types';

interface AccountDashboardProps {
  initialRoster: CatalogCard[];
  availableCards: CatalogCard[];
  initialSpend: AccountSpendSummary[];
  storageKey?: string;
}

function currency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function points(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(amount);
}

function rewardLabel(card: CatalogCard): string {
  if (card.rewardType === 'cashback') return 'cash back';
  if (card.rewardType === 'miles') return 'miles';
  if (card.rewardType === 'points') return 'points';
  return 'rewards';
}

function saveForm(categorySlug: string, monthlyAmount: string): FormData {
  const form = new FormData();
  form.set('category_slug', categorySlug);
  form.set('monthly_amount', monthlyAmount);
  return form;
}

export function AccountDashboard({
  initialRoster,
  availableCards,
  initialSpend,
  storageKey = 'ccm:dashboard:settings',
}: AccountDashboardProps) {
  const router = useRouter();
  const [spend, setSpend] = useState(initialSpend);
  const [isEditingCategories, setIsEditingCategories] = useState(false);
  const [selectedCategorySlugs, setSelectedCategorySlugs] = useState(
    () => new Set(initialSpend.map((item) => item.categorySlug)),
  );
  const [draftSelectedCategorySlugs, setDraftSelectedCategorySlugs] = useState(
    () => new Set(initialSpend.map((item) => item.categorySlug)),
  );
  const [draftSpend, setDraftSpend] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      initialSpend.map((item) => [
        item.categorySlug,
        String(item.monthlyAmount),
      ]),
    ),
  );
  const [showEarningDetails, setShowEarningDetails] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [hasLoadedSettings, setHasLoadedSettings] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      if (stored) {
        const settings: unknown = JSON.parse(stored);
        if (settings && typeof settings === 'object') {
          const saved = settings as {
            selectedCategorySlugs?: unknown;
            showEarningDetails?: unknown;
          };
          if (Array.isArray(saved.selectedCategorySlugs)) {
            const validSlugs = new Set(
              initialSpend.map((item) => item.categorySlug),
            );
            const selectedSlugs = saved.selectedCategorySlugs.filter(
              (slug): slug is string =>
                typeof slug === 'string' && validSlugs.has(slug),
            );
            startTransition(() => {
              setSelectedCategorySlugs(new Set(selectedSlugs));
            });
          }
          if (typeof saved.showEarningDetails === 'boolean') {
            startTransition(() => {
              setShowEarningDetails(saved.showEarningDetails as boolean);
            });
          }
        }
      }
    } catch {
      // Browser storage is optional; the dashboard remains usable without it.
    } finally {
      startTransition(() => setHasLoadedSettings(true));
    }
  }, [initialSpend, storageKey]);

  useEffect(() => {
    if (!hasLoadedSettings) return;
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          selectedCategorySlugs: [...selectedCategorySlugs],
          showEarningDetails,
        }),
      );
    } catch {
      // Browser storage is optional; the dashboard remains usable without it.
    }
  }, [
    hasLoadedSettings,
    selectedCategorySlugs,
    showEarningDetails,
    storageKey,
  ]);
  const visibleSpend = useMemo(
    () => spend.filter((item) => selectedCategorySlugs.has(item.categorySlug)),
    [selectedCategorySlugs, spend],
  );

  const rewards = useMemo(
    () =>
      calculateDashboardRewards({
        roster: initialRoster,
        spend: visibleSpend,
      }),
    [initialRoster, visibleSpend],
  );
  const recommendations = useMemo(() => {
    const rosterIds = new Set(initialRoster.map((card) => card.cardId));
    return availableCards
      .filter((card) => !rosterIds.has(card.cardId))
      .map((card) => ({
        card,
        rewards: calculateIncrementalAnnualRewards({
          candidate: card,
          roster: initialRoster,
          spend: visibleSpend,
        }),
      }))
      .filter((item) => item.rewards.netAnnualRewards > 0)
      .sort(
        (left, right) =>
          right.rewards.netAnnualRewards - left.rewards.netAnnualRewards,
      )
      .slice(0, 3);
  }, [availableCards, initialRoster, visibleSpend]);

  function beginEdit() {
    setDraftSelectedCategorySlugs(new Set(selectedCategorySlugs));
    setDraftSpend(
      Object.fromEntries(
        spend.map((item) => [item.categorySlug, String(item.monthlyAmount)]),
      ),
    );
    setIsEditingCategories(true);
    setError(null);
  }

  function toggleDraftCategory(categorySlug: string) {
    setDraftSelectedCategorySlugs((current) => {
      const next = new Set(current);
      if (next.has(categorySlug)) next.delete(categorySlug);
      else next.add(categorySlug);
      return next;
    });
  }

  function saveCategorySettings() {
    setError(null);
    const updatedSpend = spend.map((item) => {
      const normalized = (draftSpend[item.categorySlug] ?? '').trim();
      const amount = Number(normalized);
      return { ...item, normalized, amount };
    });
    if (
      updatedSpend.some(
        (item) =>
          !item.normalized || !Number.isFinite(item.amount) || item.amount < 0,
      )
    ) {
      setError('Enter a monthly amount of $0 or more for each category.');
      return;
    }
    startTransition(async () => {
      try {
        await Promise.all(
          updatedSpend
            .filter(
              (item) =>
                item.amount !==
                spend.find((entry) => entry.categorySlug === item.categorySlug)
                  ?.monthlyAmount,
            )
            .map((item) =>
              saveCategorySpendAction(
                saveForm(item.categorySlug, item.normalized),
              ),
            ),
        );
        setSpend(
          updatedSpend.map((item) => ({
            categorySlug: item.categorySlug,
            categoryName: item.categoryName,
            monthlyAmount: item.amount,
          })),
        );
        setSelectedCategorySlugs(new Set(draftSelectedCategorySlugs));
        setIsEditingCategories(false);
        router.refresh();
      } catch {
        setError('We could not save that spending amount. Please try again.');
      }
    });
  }

  return (
    <div className="dashboard-stack">
      <section
        aria-labelledby="category-recommendations-heading"
        className="dashboard-panel"
      >
        <div className="dashboard-panel__heading">
          <div>
            <p className="eyebrow">Your reward plan</p>
            <h2 id="category-recommendations-heading">
              Use the right card for each category
            </h2>
          </div>
          <div className="dashboard-panel__actions">
            <button
              className="secondary-action dashboard-edit-button"
              onClick={beginEdit}
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m4 16.5-.8 3.8 3.8-.8L18.5 8a2.1 2.1 0 0 0-3-3L4 16.5Z" />
                <path d="m13.5 6.5 4 4" />
              </svg>
              Edit categories
            </button>
            <label className="dashboard-toggle">
              <input
                aria-label="Show earning details"
                checked={showEarningDetails}
                onChange={(event) =>
                  setShowEarningDetails(event.target.checked)
                }
                type="checkbox"
              />
              <span>Show earning details</span>
            </label>
          </div>
        </div>

        {isEditingCategories ? (
          <div
            aria-label="Edit categories"
            className="dashboard-category-editor"
            role="group"
          >
            <p className="dashboard-panel__note">
              Choose the categories to include and update their typical monthly
              spending.
            </p>
            <div className="dashboard-category-editor__list">
              {spend.map((item) => {
                const isSelected = draftSelectedCategorySlugs.has(
                  item.categorySlug,
                );
                return (
                  <div
                    className="dashboard-category-editor__item"
                    key={item.categorySlug}
                  >
                    <label>
                      <input
                        aria-label={`Show ${item.categoryName}`}
                        checked={isSelected}
                        onChange={() => toggleDraftCategory(item.categorySlug)}
                        type="checkbox"
                      />
                      <span>{item.categoryName}</span>
                    </label>
                    <label className="dashboard-category-editor__amount">
                      <span>Monthly spend</span>
                      <input
                        aria-label={`${item.categoryName} monthly spending`}
                        disabled={!isSelected}
                        inputMode="decimal"
                        min="0"
                        onChange={(event) =>
                          setDraftSpend((current) => ({
                            ...current,
                            [item.categorySlug]: event.target.value,
                          }))
                        }
                        type="number"
                        value={draftSpend[item.categorySlug] ?? '0'}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
            <div className="dashboard-category-editor__actions">
              <button
                className="primary-action"
                disabled={isPending}
                onClick={saveCategorySettings}
                type="button"
              >
                Save category settings
              </button>
              <button
                className="text-button"
                disabled={isPending}
                onClick={() => setIsEditingCategories(false)}
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {visibleSpend.length > 0 ? (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <caption className="visually-hidden">
                Recommended card by spending category
              </caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Monthly spend</th>
                  <th scope="col">Use this card</th>
                  <th scope="col">Annual rewards</th>
                </tr>
              </thead>
              <tbody>
                {visibleSpend.map((source) => {
                  const item = rewards.categories.find(
                    (entry) => entry.categorySlug === source.categorySlug,
                  );
                  const hasSpending = source.monthlyAmount > 0;
                  return (
                    <tr key={source.categorySlug}>
                      <th scope="row">{source.categoryName}</th>
                      <td>{currency(source.monthlyAmount)}</td>
                      <td>
                        <strong>
                          {initialRoster.length === 0
                            ? 'Add a card to see recommendations'
                            : hasSpending
                              ? (item?.cardName ?? 'No matching roster reward')
                              : 'Add monthly spending to calculate'}
                        </strong>
                        {showEarningDetails ? (
                          <span className="dashboard-table__detail">
                            {initialRoster.length === 0
                              ? 'Add a card to calculate rewards'
                              : hasSpending && item?.earningDetail
                                ? item.earningDetail
                                : 'Edit this category to include it'}
                          </span>
                        ) : null}
                      </td>
                      <td>{currency(item?.annualRewardValue ?? 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="dashboard-empty-state">
            <h3>Add spending and cards to see your plan</h3>
            <p>
              Complete the survey and add your current cards to get
              category-by-category guidance.
            </p>
          </div>
        )}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="annual-rewards-heading"
        className="dashboard-panel dashboard-summary"
      >
        <div>
          <p className="eyebrow">Your bottom line</p>
          <h2 id="annual-rewards-heading">Estimated annual rewards earned</h2>
          <p className="dashboard-summary__total">
            {currency(rewards.netAnnualRewards)}
          </p>
          <p className="dashboard-panel__note">
            Based on suggested all-around usage, minus annual card fees.
          </p>
        </div>
        <div className="dashboard-summary__grid">
          <div>
            <span className="dashboard-summary__label">Cash back</span>
            <strong>{currency(rewards.cashbackValue)}</strong>
          </div>
          <div>
            <span className="dashboard-summary__label">Travel points</span>
            <strong>{points(rewards.pointsEarned)} points</strong>
            <span className="dashboard-summary__detail">
              {currency(rewards.pointsValue)} estimated value
            </span>
          </div>
          <div>
            <span className="dashboard-summary__label">Annual fees</span>
            <strong>−{currency(rewards.annualFees)}</strong>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="recommend-cards-heading"
        className="dashboard-panel dashboard-recommendations"
      >
        <div className="dashboard-panel__heading">
          <div>
            <p className="eyebrow">Optional</p>
            <h2 id="recommend-cards-heading">Grow your roster</h2>
          </div>
          <button
            className="secondary-action"
            onClick={() => setShowRecommendations((open) => !open)}
            type="button"
          >
            {showRecommendations ? 'Hide recommendations' : 'Recommend cards'}
          </button>
        </div>
        {showRecommendations ? (
          recommendations.length > 0 ? (
            <ul className="recommendation-list">
              {recommendations.map(({ card, rewards: cardRewards }) => (
                <li key={card.cardId}>
                  <div>
                    <strong>{card.cardName}</strong>
                    <span>
                      {card.issuer} · {rewardLabel(card)}
                    </span>
                    {cardRewards.suggestedCategories.map(
                      ({ categorySlug, categoryName, currentCardName }) => (
                        <span key={categorySlug}>
                          {currentCardName === null
                            ? `Suggested for ${categoryName}.`
                            : `Suggested instead of ${currentCardName} for ${categoryName}.`}
                        </span>
                      ),
                    )}
                    <Link
                      aria-label={`View ${card.cardName} details`}
                      className="text-link"
                      href={`/results#card-${card.slug}`}
                    >
                      View card details
                    </Link>
                  </div>
                  <strong>
                    {currency(cardRewards.netAnnualRewards)} net annual rewards
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dashboard-panel__note">
              Your current roster already covers the saved spending categories.
            </p>
          )
        ) : null}
      </section>
    </div>
  );
}
