import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  review: vi.fn(),
  refresh: vi.fn(),
  requestData: vi.fn(),
  getAdmin: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
  usePathname: () => '/account/card-requests',
}));
vi.mock('../../lib/card-requests/actions', () => ({
  submitCardRequestAction: mocks.submit,
  reviewCardRequestAction: mocks.review,
}));
vi.mock('../../lib/account/data', () => ({
  getAuthenticatedUser: async () => ({ id: 'owner' }),
}));
vi.mock('../../lib/auth/server', () => ({
  createAuthServerClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({ order: () => ({ range: mocks.requestData }) }),
        }),
      }),
    }),
  }),
}));
vi.mock('../../lib/card-requests/admin-data', () => ({
  getAdminCardRequests: mocks.getAdmin,
  REQUEST_COLUMNS: '*',
}));
vi.mock('../../lib/data/catalog', async () => ({
  getCatalogData: async () =>
    (await import('../fixtures/catalog')).catalogFixture,
}));
import { CardRequestForm } from '../../components/card-request-form';
import { AdminCardRequests } from '../../components/admin-card-requests';
import CardRequestsPage from '../../app/account/card-requests/page';
import AdminPage from '../../app/admin/card-requests/page';
import { catalogFixture } from '../fixtures/catalog';
import type { CardRequest } from '../../lib/card-requests/types';
const request: CardRequest = {
  request_id: 1,
  user_id: 'owner',
  issuer: 'Issuer',
  card_name: 'Requested Card',
  comments: 'Please add it.',
  application_url: 'https://issuer.example/apply',
  published_card_id: null,
  decision_note: null,
  reward_types: [],
  notification_email: null,
  status: 'pending',
  created_at: '2026-12-01T00:00:00Z',
  reviewed_at: null,
  reviewed_by: null,
};
describe('card request pages', () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.submit.mockResolvedValue({ ok: true });
    mocks.review.mockResolvedValue({ ok: true });
    mocks.getAdmin.mockResolvedValue({ requests: [], count: 0 });
    mocks.requestData.mockResolvedValue({ data: [], error: null, count: 0 });
  });
  it('submits a simple request, resets on success, and refreshes history', async () => {
    const user = userEvent.setup();
    render(<CardRequestForm />);
    await user.type(screen.getByLabelText('Card issuer'), 'Issuer');
    await user.type(screen.getByLabelText('Card name'), 'Requested Card');
    await user.type(
      screen.getByLabelText('Card application link'),
      'https://issuer.example/apply',
    );
    await user.click(screen.getByRole('button', { name: 'Submit card' }));
    expect(await screen.findByRole('status')).toHaveTextContent('submitted');
    expect(mocks.submit).toHaveBeenCalled();
    expect(screen.getByLabelText('Card name')).toHaveValue('');
    expect(mocks.refresh).toHaveBeenCalled();
  });
  it('preserves input and focuses a field after validation failure', async () => {
    mocks.submit.mockResolvedValue({
      ok: false,
      error: 'Use HTTPS.',
      field: 'application_url',
    });
    render(<CardRequestForm />);
    fireEvent.change(screen.getByLabelText('Card name'), {
      target: { value: 'Keep me' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: 'Submit card' }).closest('form')!,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Use HTTPS.');
    expect(screen.getByLabelText('Card name')).toHaveValue('Keep me');
    await waitFor(() =>
      expect(screen.getByLabelText('Card application link')).toHaveFocus(),
    );
  });
  it('renders history with decisions, catalog links and pagination', async () => {
    mocks.requestData.mockResolvedValue({
      data: [
        {
          ...request,
          status: 'approved',
          published_card_id: 7,
          decision_note: 'Added.',
        },
      ],
      count: 42,
    });
    render(
      await CardRequestsPage({ searchParams: Promise.resolve({ page: '2' }) }),
    );
    expect(screen.getByText('Added.')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'View in catalog' }),
    ).toHaveAttribute('href', '/results#card-7');
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '?page=1',
    );
    expect(screen.getByRole('link', { name: 'Next' })).toBeVisible();
  });
  it('shows the empty history and errors instead of silently claiming no requests', async () => {
    render(await CardRequestsPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByText(/haven’t requested/)).toBeVisible();
    mocks.requestData.mockResolvedValue({ error: { message: 'offline' } });
    await expect(
      CardRequestsPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow('Unable to load');
  });
  it('shows the screenshot empty review state', async () => {
    render(
      await AdminPage({ searchParams: Promise.resolve({ status: 'invalid' }) }),
    );
    expect(
      screen.getByRole('heading', { name: 'Admin Card Review' }),
    ).toBeVisible();
    expect(screen.getByText('No submissions awaiting review')).toBeVisible();
    expect(mocks.getAdmin).toHaveBeenCalledWith('pending', 1);
  });
  it('selects a submission and rejects with a decision note', async () => {
    const user = userEvent.setup();
    render(
      <AdminCardRequests
        requests={[request]}
        catalog={catalogFixture}
        status="pending"
        count={1}
        page={1}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Requested Card/ }));
    expect(screen.getByText('Original submission · pending')).toBeVisible();
    expect(
      screen.getByLabelText('Credit requirement', { exact: true }),
    ).toBeRequired();
    expect(
      screen.getByLabelText('Reward type', { exact: true }),
    ).toBeRequired();
    await user.selectOptions(screen.getByLabelText('Decision'), 'reject');
    await user.type(
      screen.getByLabelText('Decision note (required)'),
      'Already available.',
    );
    await user.click(screen.getByRole('button', { name: 'Reject request' }));
    await waitFor(() => expect(mocks.review).toHaveBeenCalled());
    const form = mocks.review.mock.calls[0][0] as FormData;
    expect(form.get('decision')).toBe('reject');
    expect(form.get('decision_note')).toBe('Already available.');
    expect(await screen.findByRole('status')).toHaveTextContent('successfully');
  });
  it('links an existing card and keeps failed edits available', async () => {
    mocks.review.mockResolvedValue({ ok: false, error: 'Try again.' });
    const user = userEvent.setup();
    render(
      <AdminCardRequests
        requests={[request]}
        catalog={catalogFixture}
        status="pending"
        count={26}
        page={2}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Requested Card/ }));
    await user.selectOptions(screen.getByLabelText('Decision'), 'link');
    await user.selectOptions(
      screen.getByLabelText('Existing active card'),
      String(
        catalogFixture.creditCards.find((card) => card.is_active)!.card_id,
      ),
    );
    await user.click(
      screen.getByRole('button', { name: 'Approve and link card' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Try again.');
    expect(screen.getByLabelText('Decision')).toHaveValue('link');
  });
  it('renders completed requests read-only', () => {
    render(
      <AdminCardRequests
        requests={[
          {
            ...request,
            status: 'approved',
            published_card_id: 5,
            decision_note: 'Done.',
          },
        ]}
        catalog={catalogFixture}
        status="approved"
        count={1}
        page={1}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Requested Card/ }));
    expect(screen.getByText('Done.')).toBeVisible();
    expect(screen.queryByLabelText('Decision')).not.toBeInTheDocument();
  });
});
