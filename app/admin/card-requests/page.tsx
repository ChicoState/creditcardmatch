import { AdminCardRequests } from '../../../components/admin-card-requests';
import { getAdminCardRequests } from '../../../lib/card-requests/admin-data';
import { getCatalogData } from '../../../lib/data/catalog';
export default async function AdminCardRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const query = await searchParams;
  const status = ['pending', 'approved', 'rejected'].includes(
    query.status ?? '',
  )
    ? query.status!
    : 'pending';
  const page = Math.min(
    10000,
    Math.max(1, Math.floor(Number(query.page) || 1)),
  );
  // Authorize before fetching review data or constructing the editor.
  const { requests, count } = await getAdminCardRequests(status, page);
  const catalog = await getCatalogData();
  return (
    <main className="page-shell review-page">
      <h1>Admin Card Review</h1>
      <AdminCardRequests
        key={`${status}-${page}`}
        requests={requests}
        count={count}
        catalog={catalog}
        status={status}
        page={page}
      />
    </main>
  );
}
