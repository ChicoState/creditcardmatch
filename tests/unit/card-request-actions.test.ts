import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));
vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({
    auth: { getUser: mocks.getUser },
    rpc: mocks.rpc,
  }),
}));
vi.mock('../../lib/data/catalog', () => ({
  getCatalogData: async () => ({ rewardCategories: [], filters: [] }),
}));
import {
  reviewCardRequestAction,
  submitCardRequestAction,
} from '../../lib/card-requests/actions';
function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    card_name: 'Card',
    issuer: 'Issuer',
    application_url: 'https://issuer.example',
    request_id: '1',
    decision: 'reject',
    decision_note: 'Already available.',
  }))
    data.set(key, value);
  return data;
}
describe('card request server boundary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    mocks.rpc.mockImplementation(async (name: string) =>
      name === 'is_admin' ? { data: true } : { data: 1 },
    );
  });
  it('never trusts a supplied owner or approved status on submission', async () => {
    const data = form();
    data.set('user_id', 'other');
    data.set('status', 'approved');
    expect(await submitCardRequestAction(data)).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledWith('submit_card_request', {
      p_card_name: 'Card',
      p_issuer: 'Issuer',
      p_application_url: 'https://issuer.example',
      p_comments: null,
    });
    expect(mocks.revalidate).toHaveBeenCalled();
  });
  it('blocks unauthenticated requests before accessing the database functions', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect((await submitCardRequestAction(form())).ok).toBe(false);
    expect((await reviewCardRequestAction(form())).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('fails closed on admin-check errors', async () => {
    mocks.rpc.mockResolvedValue({ data: true, error: { message: 'offline' } });
    expect((await reviewCardRequestAction(form())).ok).toBe(false);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it('rejects malformed decisions and missing rejection notes', async () => {
    for (const [key, value] of [
      ['request_id', '0'],
      ['decision', 'approved'],
      ['decision_note', ''],
    ]) {
      const data = form();
      data.set(key, value);
      expect((await reviewCardRequestAction(data)).ok).toBe(false);
    }
    expect(mocks.rpc.mock.calls.every((call) => call[0] === 'is_admin')).toBe(
      true,
    );
  });
  it('uses the transactional review function for rejection', async () => {
    expect(await reviewCardRequestAction(form())).toEqual({ ok: true });
    expect(mocks.rpc).toHaveBeenLastCalledWith('review_card_request', {
      p_request_id: 1,
      p_decision: 'reject',
      p_card: null,
      p_existing_card_id: null,
      p_note: 'Already available.',
    });
  });
  it('reports concurrent review conflicts and never reports success on failure', async () => {
    mocks.rpc.mockImplementation(async (name: string) =>
      name === 'is_admin'
        ? { data: true }
        : { error: { message: 'Request already reviewed' } },
    );
    expect(await reviewCardRequestAction(form())).toMatchObject({
      ok: false,
      error: expect.stringContaining('already reviewed'),
    });
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
  it('validates publication and existing-card IDs before calling review', async () => {
    const data = form();
    data.set('decision', 'publish');
    expect((await reviewCardRequestAction(data)).ok).toBe(false);
    data.set('decision', 'link');
    data.set('existing_card_id', '1.5');
    expect((await reviewCardRequestAction(data)).ok).toBe(false);
    data.set('existing_card_id', '7');
    expect((await reviewCardRequestAction(data)).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      'review_card_request',
      expect.objectContaining({ p_decision: 'link', p_existing_card_id: 7 }),
    );
  });
});
