// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: vi.fn(async () => ({
    auth: { getUser: mocks.getUser },
    from: mocks.from,
  })),
}));

import { saveCategorySpendAction } from '../../lib/account/actions';

describe('saveCategorySpendAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
    });
    mocks.from.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return { upsert: vi.fn().mockResolvedValue({ error: null }) };
      }
      if (table === 'reward_categories') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: vi
                .fn()
                .mockResolvedValue({ data: { category_id: 7 }, error: null }),
            })),
          })),
        };
      }
      if (table === 'user_category_spend') {
        return {
          upsert: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });
  });

  it('ensures the account profile exists before saving spending', async () => {
    const form = new FormData();
    form.set('category_slug', 'groceries');
    form.set('monthly_amount', '425');

    await saveCategorySpendAction(form);

    expect(mocks.from).toHaveBeenCalledWith('profiles');
    expect(mocks.from).toHaveBeenCalledWith('user_category_spend');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/account/dashboard');
  });
});
