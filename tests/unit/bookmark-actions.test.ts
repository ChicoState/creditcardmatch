// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toggleBookmark } from '../../lib/bookmarks/actions';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  catalogSelect: vi.fn(),
  catalogEq: vi.fn(),
  maybeSingle: vi.fn(),
  profileUpsert: vi.fn(),
  bookmarkUpsert: vi.fn(),
  bookmarkDelete: vi.fn(),
  deleteByUser: vi.fn(),
  deleteByCard: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  }),
}));

const userId = '11111111-1111-4111-8111-111111111111';
const otherUserId = '22222222-2222-4222-8222-222222222222';
const cardId = 10;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getUser.mockResolvedValue({
    data: { user: { id: userId, user_metadata: { username: 'reader' } } },
  });
  const tables = {
    credit_cards: { select: mocks.catalogSelect },
    profiles: { upsert: mocks.profileUpsert },
    bookmarks: { upsert: mocks.bookmarkUpsert, delete: mocks.bookmarkDelete },
  };
  mocks.from.mockImplementation((table: keyof typeof tables) => tables[table]);
  mocks.catalogSelect.mockReturnValue({ eq: mocks.catalogEq });
  mocks.catalogEq.mockReturnValue({ maybeSingle: mocks.maybeSingle });
  mocks.maybeSingle.mockResolvedValue({
    data: { card_id: cardId, is_active: true },
    error: null,
  });
  mocks.profileUpsert.mockResolvedValue({ error: null });
  mocks.bookmarkUpsert.mockResolvedValue({ error: null });
  mocks.bookmarkDelete.mockReturnValue({ eq: mocks.deleteByUser });
  mocks.deleteByUser.mockReturnValue({ eq: mocks.deleteByCard });
  mocks.deleteByCard.mockResolvedValue({ data: null, error: null, count: 0 });
});

describe('toggleBookmark', () => {
  it.each([true, false])(
    'rejects a guest toggling to %s without accessing tables',
    async (bookmarked) => {
      mocks.getUser.mockResolvedValue({ data: { user: null } });

      expect(await toggleBookmark(cardId, bookmarked)).toEqual({
        ok: false,
        error: 'Please log in to bookmark cards.',
      });
      expect(mocks.getUser).toHaveBeenCalledOnce();
      expect(mocks.from).not.toHaveBeenCalled();
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each([
    { invalidCardId: 0, bookmarked: true },
    { invalidCardId: 1.5, bookmarked: false },
    { invalidCardId: cardId, bookmarked: 'false' },
  ])(
    'rejects invalid input $invalidCardId / $bookmarked without accessing tables',
    async ({ invalidCardId, bookmarked }) => {
      expect(
        await toggleBookmark(invalidCardId, bookmarked as boolean),
      ).toEqual({
        ok: false,
        error: 'That bookmark request is invalid.',
      });
      expect(mocks.from).not.toHaveBeenCalled();
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );

  it.each([
    {
      scenario: 'inactive',
      data: { card_id: cardId, is_active: false },
      error: null,
    },
    { scenario: 'missing', data: null, error: null },
    { scenario: 'unreadable', data: null, error: { code: '42501' } },
  ])(
    'rejects adding an $scenario card before any writes',
    async ({ data, error }) => {
      mocks.maybeSingle.mockResolvedValue({ data, error });

      expect(await toggleBookmark(cardId, true)).toEqual({
        ok: false,
        error: 'That card is no longer available.',
      });
      expect(mocks.from.mock.calls).toEqual([['credit_cards']]);
      expect(mocks.catalogEq).toHaveBeenCalledExactlyOnceWith(
        'card_id',
        cardId,
      );
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );

  it('treats a repeated add as success by ignoring conflicts on the owner/card pair', async () => {
    expect(await toggleBookmark(cardId, true)).toEqual({ ok: true });
    expect(await toggleBookmark(cardId, true)).toEqual({ ok: true });

    const scopedUpsert = [
      { user_id: userId, card_id: cardId },
      { onConflict: 'user_id,card_id', ignoreDuplicates: true },
    ];
    expect(mocks.bookmarkUpsert.mock.calls).toEqual([
      scopedUpsert,
      scopedUpsert,
    ]);
    expect(mocks.revalidatePath.mock.calls).toEqual([
      ['/results'],
      ['/bookmarks'],
      ['/results'],
      ['/bookmarks'],
    ]);
  });

  it('uses the session owner for every write even when supplied another user ID', async () => {
    const callWithExtraInput: (
      id: number,
      bookmarked: boolean,
      input: { userId: string },
    ) => ReturnType<typeof toggleBookmark> = toggleBookmark;

    expect(
      await callWithExtraInput(cardId, true, { userId: otherUserId }),
    ).toEqual({ ok: true });
    expect(
      await callWithExtraInput(cardId, false, { userId: otherUserId }),
    ).toEqual({ ok: true });

    expect(mocks.from.mock.calls).toEqual([
      ['credit_cards'],
      ['profiles'],
      ['bookmarks'],
      ['bookmarks'],
    ]);
    expect(mocks.catalogEq).toHaveBeenCalledExactlyOnceWith('card_id', cardId);
    expect(mocks.profileUpsert).toHaveBeenCalledExactlyOnceWith(
      { id: userId, first_name: 'reader' },
      { onConflict: 'id' },
    );
    expect(mocks.bookmarkUpsert).toHaveBeenCalledExactlyOnceWith(
      { user_id: userId, card_id: cardId },
      { onConflict: 'user_id,card_id', ignoreDuplicates: true },
    );
    expect(mocks.bookmarkDelete).toHaveBeenCalledOnce();
    expect(mocks.deleteByUser).toHaveBeenCalledExactlyOnceWith(
      'user_id',
      userId,
    );
    expect(mocks.deleteByCard).toHaveBeenCalledExactlyOnceWith(
      'card_id',
      cardId,
    );
  });

  it('succeeds and revalidates when deletion matches no bookmark', async () => {
    expect(await toggleBookmark(cardId, false)).toEqual({ ok: true });
    expect(mocks.from.mock.calls).toEqual([['bookmarks']]);
    expect(mocks.deleteByUser).toHaveBeenCalledExactlyOnceWith(
      'user_id',
      userId,
    );
    expect(mocks.deleteByCard).toHaveBeenCalledExactlyOnceWith(
      'card_id',
      cardId,
    );
    expect(mocks.revalidatePath.mock.calls).toEqual([
      ['/results'],
      ['/bookmarks'],
    ]);
  });

  it.each([
    {
      operation: 'profile upsert',
      query: mocks.profileUpsert,
      bookmarked: true,
      message: 'We could not save that bookmark.',
    },
    {
      operation: 'bookmark upsert',
      query: mocks.bookmarkUpsert,
      bookmarked: true,
      message: 'We could not save that bookmark.',
    },
    {
      operation: 'bookmark deletion',
      query: mocks.deleteByCard,
      bookmarked: false,
      message: 'We could not remove that bookmark.',
    },
  ])(
    'returns an error without revalidation when $operation fails',
    async ({ query, bookmarked, message }) => {
      query.mockResolvedValue({ error: { code: '42501' } });

      expect(await toggleBookmark(cardId, bookmarked)).toEqual({
        ok: false,
        error: message,
      });
      expect(query).toHaveBeenCalledOnce();
      expect(mocks.revalidatePath).not.toHaveBeenCalled();
    },
  );
});
