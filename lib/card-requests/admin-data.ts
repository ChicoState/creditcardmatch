import { redirect } from 'next/navigation';
import { createAuthServerClient } from '../auth/server';
import { getAuthenticatedUser } from '../account/data';
import type { CardRequest } from './types';
export const REQUEST_COLUMNS =
  'request_id, user_id, card_name, issuer, application_url, published_card_id, decision_note, reward_types, notification_email, comments, status, reviewed_at, reviewed_by, created_at';
export async function getAdminCardRequests(
  status = 'pending',
  page = 1,
): Promise<{ requests: CardRequest[]; count: number }> {
  await getAuthenticatedUser('/admin/card-requests');
  const auth = await createAuthServerClient();
  const { data: admin, error: adminError } = await auth.rpc('is_admin');
  if (adminError || admin !== true) redirect('/account/current-cards');
  const { data, error, count } = await auth
    .from('card_requests')
    .select(REQUEST_COLUMNS, { count: 'exact' })
    .eq('status', status)
    .order('created_at', { ascending: true })
    .order('request_id')
    .range((page - 1) * 25, page * 25 - 1);
  if (error) throw new Error('Unable to load card requests.');
  return { requests: (data ?? []) as CardRequest[], count: count ?? 0 };
}
