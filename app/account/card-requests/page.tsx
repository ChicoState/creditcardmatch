import Link from 'next/link';
import { CardRequestForm } from '../../../components/card-request-form';
import { getAuthenticatedUser } from '../../../lib/account/data';
import { createAuthServerClient } from '../../../lib/auth/server';
import { REQUEST_COLUMNS } from '../../../lib/card-requests/admin-data';
import type { CardRequest } from '../../../lib/card-requests/types';

export default async function CardRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await getAuthenticatedUser('/account/card-requests');
  const query = await searchParams;
  const page = Math.min(
    10000,
    Math.max(1, Math.floor(Number(query.page) || 1)),
  );
  const auth = await createAuthServerClient();
  const { data, error, count } = await auth
    .from('card_requests')
    .select(REQUEST_COLUMNS, { count: 'exact' })
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .order('request_id', { ascending: false })
    .range((page - 1) * 20, page * 20 - 1);
  if (error) {
    console.warn('Card request history unavailable.', { code: error.code });
  }
  return (
    <main className="page-shell request-page">
      <h1>Enter a card and its details</h1>
      <CardRequestForm />
      <section
        className="request-history"
        aria-labelledby="request-history-heading"
      >
        <h2 id="request-history-heading">Your requests</h2>
        {error ? (
          <div role="status">
            <p>Your request history is temporarily unavailable.</p>
            <a href={`?page=${page}`}>Reload request history</a>
          </div>
        ) : data?.length ? (
          <ul>
            {(data as CardRequest[]).map((request) => (
              <li key={request.request_id}>
                <div>
                  <h3>{request.card_name}</h3>
                  <p>
                    {request.issuer} ·{' '}
                    {new Date(request.created_at).toLocaleDateString('en-US', {
                      timeZone: 'UTC',
                    })}
                  </p>
                </div>
                <span className="request-status">{request.status}</span>
                {request.decision_note ? (
                  <p className="request-history-note">
                    {request.decision_note}
                  </p>
                ) : null}
                {request.published_card_id ? (
                  <Link href={`/results#card-${request.published_card_id}`}>
                    View in catalog
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p>You haven’t requested any cards yet.</p>
        )}
        {!error && (
          <nav className="request-actions" aria-label="Request history pages">
            {page > 1 ? <Link href={`?page=${page - 1}`}>Previous</Link> : null}
            {page * 20 < (count ?? 0) ? (
              <Link href={`?page=${page + 1}`}>Next</Link>
            ) : null}
          </nav>
        )}
      </section>
    </main>
  );
}
