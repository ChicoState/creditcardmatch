import { describe, expect, it } from 'vitest';

import { filterCurrentCards } from '../../lib/catalog/filter-cards';
import { selectVisibleCatalogCards } from '../../lib/catalog/visibility';
import { catalogFixture } from '../fixtures/catalog';

describe('current-card catalog filtering', () => {
  const cards = selectVisibleCatalogCards(catalogFixture);

  it('hides current cards by default', () => {
    expect(
      filterCurrentCards(cards, new Set([cards[0].cardId]), false),
    ).toEqual([cards[1]]);
  });

  it('includes current cards when explicitly enabled', () => {
    expect(filterCurrentCards(cards, new Set([cards[0].cardId]), true)).toEqual(
      cards,
    );
  });
});
