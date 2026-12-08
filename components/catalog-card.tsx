'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { addCardAction, removeCardAction } from '../lib/account/actions';
import type { CardMatch } from '../lib/catalog/rank-cards';
import type { CatalogCard } from '../lib/catalog/types';
import { ApplyLink } from './apply-link';
import { BookmarkButton } from './bookmark-button';
import { CompareButton } from './comparison-cart';
import { CardArtwork } from './card-artwork';

export type SavedCardKind = 'bookmark' | 'owned';

interface CatalogCardProps {
  card: CatalogCard;
  isAuthenticated: boolean;
  initialBookmarked: boolean;
  isOwned?: boolean;
  onSavedCardChange?: (kind: SavedCardKind, saved: boolean) => void;
  matchedLabels?: string[];
  cardMatch?: CardMatch;
  surveyMode?: boolean;
  showingBroaderOptions?: boolean;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatNetwork(network: NonNullable<CatalogCard['network']>): string {
  if (network === 'amex') return 'American Express';
  return `${network[0].toUpperCase()}${network.slice(1)}`;
}

export function CatalogCardView({
  card,
  isAuthenticated,
  initialBookmarked,
  isOwned,
  onSavedCardChange,
  matchedLabels = [],
  cardMatch,
  surveyMode = false,
  showingBroaderOptions = false,
}: CatalogCardProps) {
  const router = useRouter();
  const [ownershipError, setOwnershipError] = useState(false);
  const [updatingOwnership, startOwnershipUpdate] = useTransition();

  function toggleOwnership() {
    setOwnershipError(false);
    startOwnershipUpdate(async () => {
      const formData = new FormData();
      formData.set('card_id', String(card.cardId));
      try {
        if (isOwned) {
          await removeCardAction(formData);
        } else if (!(await addCardAction(formData))) {
          setOwnershipError(true);
          return;
        }
        onSavedCardChange?.('owned', !isOwned);
        router.refresh();
      } catch {
        setOwnershipError(true);
      }
    });
  }

  const rating = showingBroaderOptions
    ? 'Broader option'
    : (cardMatch?.rating ?? 'Review fit');

  return (
    <article id={`card-${card.cardId}`} className="result-card">
      <span
        id={`card-${card.slug}`}
        className="catalog-card-anchor"
        aria-hidden="true"
      />
      <div className="card-heading">
        <div>
          <p className="card-issuer">
            <ApplyLink card={card} inline />
          </p>
          <h2>{card.cardName}</h2>
        </div>
        <div className="card-labels">
          <BookmarkButton
            cardId={card.cardId}
            cardName={card.cardName}
            initialBookmarked={initialBookmarked}
            isAuthenticated={isAuthenticated}
            onBookmarkChange={(bookmarked) =>
              onSavedCardChange?.('bookmark', bookmarked)
            }
          />
          {isAuthenticated && isOwned !== undefined && (
            <button
              aria-label={
                isOwned
                  ? `Owned Card: remove ${card.cardName} from Owned Cards`
                  : `Not Owned: add ${card.cardName} to Owned Cards`
              }
              className={
                isOwned ? 'ownership-label is-owned' : 'ownership-label'
              }
              disabled={updatingOwnership}
              onClick={toggleOwnership}
              type="button"
            >
              {updatingOwnership
                ? 'Updating…'
                : isOwned
                  ? 'Owned Card'
                  : 'Not Owned'}
            </button>
          )}
          {ownershipError && (
            <p className="card-action-error" role="status">
              Could not update ownership. Try again.
            </p>
          )}
          {surveyMode && (
            <span
              className={`match-label match-label-${rating
                .toLocaleLowerCase()
                .replaceAll(' ', '-')}`}
            >
              {rating}
            </span>
          )}
          {!card.isVerified && (
            <span className="unverified-label">Unverified</span>
          )}
        </div>
      </div>

      <CardArtwork slug={card.slug} cardName={card.cardName} />

      <dl className="card-details">
        {card.network && (
          <div>
            <dt>Network</dt>
            <dd>{formatNetwork(card.network)}</dd>
          </div>
        )}
        <div>
          <dt>Annual fee</dt>
          <dd>
            {card.annualFeeWaivedFirstYear
              ? '$0 first year'
              : formatCurrency(card.annualFee)}
          </dd>
        </div>
        {card.oneTimeFee !== null && card.oneTimeFee !== 0 && (
          <div>
            <dt>One-time fee</dt>
            <dd>{formatCurrency(card.oneTimeFee)}</dd>
          </div>
        )}
        {card.monthlyFee !== null && card.monthlyFee !== 0 && (
          <div>
            <dt>Monthly fee</dt>
            <dd>{formatCurrency(card.monthlyFee)}</dd>
          </div>
        )}
        {card.isSecured && (
          <div>
            <dt>Card type</dt>
            <dd>
              Secured
              {card.securityDepositMin !== null &&
                ` · ${formatCurrency(card.securityDepositMin)} minimum deposit`}
            </dd>
          </div>
        )}
        {card.rewardType === 'none' && (
          <div>
            <dt>Rewards</dt>
            <dd>No rewards</dd>
          </div>
        )}
      </dl>

      <ul className="benefit-list">
        {card.benefits.map((benefit) => (
          <li key={benefit}>{benefit}</li>
        ))}
      </ul>
      <p className="card-description">{card.description}</p>

      <section className="recommendation-reason">
        <h3>{surveyMode ? 'Why this rating' : 'Why we show this'}</h3>
        {surveyMode && cardMatch ? (
          <ul className="score-reasons">
            {cardMatch.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : (
          <p>
            {matchedLabels.length > 0
              ? `Matches every active filter: ${matchedLabels.join(', ')}.`
              : 'No filters are active, so this card is part of the blank-slate catalog.'}
          </p>
        )}
      </section>
      <CompareButton card={card} />
    </article>
  );
}
