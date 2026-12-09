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

function currency(amount: number, fractionDigits = 0): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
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

function earningDetail(card: CatalogCard, rate: number): string {
  return card.rewardType === 'cashback'
    ? `${rate}% cashback`
    : `${rate}x ${rewardLabel(card)}`;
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
          <ul className="dashboard-categories">
            {visibleSpend.map((source) => {
              const item = rewards.categories.find(
                (entry) => entry.categorySlug === source.categorySlug,
              );
              const hasSpending = source.monthlyAmount > 0;
              return (
                <li className="dashboard-category" key={source.categorySlug}>
                  <h3>{source.categoryName}</h3>
                  <dl>
                    <div>
                      <dt>Monthly spend</dt>
                      <dd>{currency(source.monthlyAmount)}</dd>
                    </div>
                    <div>
                      <dt>Recommended card use</dt>
                      <dd>
                        {item?.allocations.length ? (
                          item.allocations.map((allocation) => (
                            <div
                              key={`${allocation.card.cardId}-${allocation.annualCap}`}
                            >
                              <strong>{allocation.cardName}</strong>
                              {item.allocations.length > 1 ||
                              allocation.annualCap !== null ? (
                                <span className="dashboard-category__detail">
                                  {currency(allocation.annualSpend, 2)} of
                                  annual spend
                                </span>
                              ) : null}
                              {showEarningDetails ? (
                                <span className="dashboard-category__detail">
                                  {earningDetail(
                                    allocation.card,
                                    allocation.rewardRate,
                                  )}
                                  {allocation.redemption &&
                                    ` · ${allocation.redemption.centsPerUnit.toLocaleString('en-US', { maximumFractionDigits: 3 })}¢ per ${allocation.card.rewardType === 'miles' ? 'mile' : 'point'} · ${allocation.redemption.label}`}
                                </span>
                              ) : null}
                            </div>
                          ))
                        ) : (
                          <strong>
                            {initialRoster.length === 0
                              ? 'Add a card to see recommendations'
                              : hasSpending
                                ? item?.cardName
                                : 'Add monthly spending to calculate'}
                          </strong>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Annual rewards</dt>
                      <dd>{currency(item?.annualRewardValue ?? 0)}</dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="dashboard-empty-state">
            <h3>Add spending and cards to see your plan</h3>
            <p>
              Complete the survey and add your owned cards to get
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
                    {currency(cardRewards.netAnnualRewards)}{' '}
                    {cardRewards.suggestedCategories.some(
                      ({ currentCardName }) => currentCardName !== null,
                    )
                      ? 'MORE net annual rewards than now'
                      : 'net annual rewards'}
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

      <details className="dashboard-panel">
        <summary>
          <strong>How did we calculate this?</strong>
        </summary>
        {rewards.categories.length > 0 ? (
          <>
            <p className="dashboard-panel__note">
              We multiply your monthly spend by 12 and apply the highest
              estimated return available for each portion. Transfer values use
              published estimates and depend on award availability.
            </p>
            <ul>
              {rewards.categories.map((category) => (
                <li key={category.categorySlug}>
                  <strong>
                    {category.categoryName} ·{' '}
                    {currency(category.monthlyAmount, 2)} per month
                  </strong>
                  <ul>
                    {category.allocations.map((allocation) => (
                      <li
                        key={`${allocation.card.cardId}-${allocation.annualCap}`}
                      >
                        {allocation.cardName} —{' '}
                        {currency(allocation.annualSpend, 2)} ×{' '}
                        {earningDetail(allocation.card, allocation.rewardRate)}
                        {allocation.redemption ? (
                          <>
                            {' = '}
                            {points(allocation.units)}{' '}
                            {rewardLabel(allocation.card)} ×{' '}
                            {allocation.redemption.centsPerUnit.toLocaleString(
                              'en-US',
                              { maximumFractionDigits: 3 },
                            )}
                            ¢ each (
                            {allocation.redemption.sourceUrl ? (
                              <a
                                className="text-link"
                                href={allocation.redemption.sourceUrl}
                              >
                                {allocation.redemption.label}
                              </a>
                            ) : (
                              allocation.redemption.label
                            )}
                            )
                          </>
                        ) : null}
                        {' = '}
                        {currency(allocation.value, 2)}
                        {allocation.annualCap !== null && (
                          <span className="dashboard-category__detail">
                            Bonus rate applies to up to{' '}
                            {currency(allocation.annualCap, 2)} of spend per
                            year.
                          </span>
                        )}
                      </li>
                    ))}
                    {category.unallocatedAnnualSpend > 0 ? (
                      <li>
                        {currency(category.unallocatedAnnualSpend, 2)} of annual
                        spend has no estimated reward.
                      </li>
                    ) : null}
                  </ul>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="dashboard-panel__note">
            Add monthly spending to see the breakdown by category.
          </p>
        )}
        <p>
          {currency(rewards.totalRewardsValue, 2)} in estimated rewards −{' '}
          {currency(rewards.annualFees, 2)} in annual fees ={' '}
          <strong>
            {currency(rewards.netAnnualRewards, 2)} net estimated annual rewards
          </strong>
        </p>
      </details>
    </div>
  );
}
