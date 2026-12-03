import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  range: vi.fn(),
  user: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`Redirect ${path}`);
  },
}));
vi.mock('../../lib/account/data', () => ({ getAuthenticatedUser: mocks.user }));
vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({ rpc: mocks.rpc, from: mocks.from }),
}));
import { getAdminCardRequests } from '../../lib/card-requests/admin-data';
describe('admin review route data guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user.mockResolvedValue({ id: 'owner' });
    mocks.rpc.mockResolvedValue({ data: true });
    const query = { eq: () => query, order: () => query, range: mocks.range };
    mocks.from.mockReturnValue({ select: () => query });
    mocks.range.mockResolvedValue({ data: [], count: 0 });
  });
  it.each([{ data: false }, { data: true, error: { message: 'offline' } }])(
    'denies non-admins and admin lookup failures before reading requests',
    async (result) => {
      mocks.rpc.mockResolvedValue(result);
      await expect(getAdminCardRequests()).rejects.toThrow(
        'Redirect /account/current-cards',
      );
      expect(mocks.from).not.toHaveBeenCalled();
    },
  );
  it('checks sign-in before reading admin data', async () => {
    mocks.user.mockRejectedValue(new Error('Redirect login'));
    await expect(getAdminCardRequests()).rejects.toThrow('Redirect login');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('paginates authorized requests and surfaces database failures', async () => {
    expect(await getAdminCardRequests('pending', 2)).toEqual({
      requests: [],
      count: 0,
    });
    expect(mocks.range).toHaveBeenCalledWith(25, 49);
    mocks.range.mockResolvedValue({ error: { message: 'offline' } });
    await expect(getAdminCardRequests()).rejects.toThrow(
      'Unable to load card requests.',
    );
  });
});
