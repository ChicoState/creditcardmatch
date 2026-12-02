import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authClient, createAuthServerClient } = vi.hoisted(() => ({
  authClient: {
    auth: { getUser: vi.fn() },
    from: vi.fn(),
  },
  createAuthServerClient: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('../../lib/auth/server', () => ({ createAuthServerClient }));

import { getCurrentCardIds } from '../../lib/account/data';

describe('getCurrentCardIds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createAuthServerClient.mockResolvedValue(authClient);
  });

  it('returns no IDs for an anonymous visitor', async () => {
    authClient.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    await expect(getCurrentCardIds()).resolves.toEqual([]);
    expect(authClient.from).not.toHaveBeenCalled();
  });

  it('loads only the authenticated user roster IDs', async () => {
    authClient.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    const eq = vi.fn().mockResolvedValue({
      data: [{ card_id: 7 }, { card_id: '12' }],
      error: null,
    });
    authClient.from.mockReturnValue({
      select: vi.fn(() => ({ eq })),
    });

    await expect(getCurrentCardIds()).resolves.toEqual([7, 12]);
    expect(authClient.from).toHaveBeenCalledWith('user_card_roster');
    expect(eq).toHaveBeenCalledWith('user_id', 'user-1');
  });
});
