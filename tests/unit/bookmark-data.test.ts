// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getBookmarkedCardIds,
  getBookmarkedCards,
} from '../../lib/bookmarks/data';
import { catalogFixture } from '../fixtures/catalog';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
}));

vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  }),
}));

const userId = '11111111-1111-4111-8111-111111111111';
const rows = [
  { card_id: 11, created_at: '2026-01-04T00:00:00Z' },
  { card_id: 12, created_at: '2026-01-03T00:00:00Z' },
  { card_id: 999, created_at: '2026-01-02T00:00:00Z' },
  { card_id: 10, created_at: '2026-01-01T00:00:00Z' },
];

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: userId } } });
  mocks.from.mockReturnValue({ select: mocks.select });
});

describe('bookmark reads', () => {
  it.each([
    { name: 'card IDs', read: getBookmarkedCardIds },
    { name: 'catalog cards', read: () => getBookmarkedCards(catalogFixture) },
  ])(
    'returns no $name for a guest without querying bookmarks',
    async ({ read }) => {
      mocks.getUser.mockResolvedValue({ data: { user: null } });

      expect(await read()).toEqual([]);
      expect(mocks.getUser).toHaveBeenCalledOnce();
      expect(mocks.from).not.toHaveBeenCalled();
    },
  );

  it('reads bookmark IDs scoped to the session owner', async () => {
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockResolvedValue({
      data: [{ card_id: 11 }, { card_id: 10 }],
      error: null,
    });

    expect(await getBookmarkedCardIds()).toEqual([11, 10]);
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('bookmarks');
    expect(mocks.select).toHaveBeenCalledExactlyOnceWith('card_id');
    expect(mocks.eq).toHaveBeenCalledExactlyOnceWith('user_id', userId);
  });

  it('reads the session owner’s visible bookmarked cards in newest-first order', async () => {
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ order: mocks.order });
    mocks.order.mockResolvedValue({ data: rows, error: null });

    const cards = await getBookmarkedCards(catalogFixture);

    expect(cards.map((card) => card.cardId)).toEqual([11, 10]);
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith('bookmarks');
    expect(mocks.select).toHaveBeenCalledExactlyOnceWith('card_id, created_at');
    expect(mocks.eq).toHaveBeenCalledExactlyOnceWith('user_id', userId);
    expect(mocks.order).toHaveBeenCalledExactlyOnceWith('created_at', {
      ascending: false,
    });
  });

  it('falls back to an empty set of IDs on a database error', async () => {
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockResolvedValue({ data: null, error: { code: '42501' } });

    expect(await getBookmarkedCardIds()).toEqual([]);
    expect(mocks.eq).toHaveBeenCalledExactlyOnceWith('user_id', userId);
  });

  it('throws a friendly error when the bookmarked cards query fails', async () => {
    mocks.select.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ order: mocks.order });
    mocks.order.mockResolvedValue({ data: null, error: { code: '42501' } });

    await expect(getBookmarkedCards(catalogFixture)).rejects.toThrow(
      'Unable to load your bookmarked cards.',
    );
    expect(mocks.eq).toHaveBeenCalledExactlyOnceWith('user_id', userId);
  });
});
