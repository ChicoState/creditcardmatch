'use server';

import { revalidatePath } from 'next/cache';
import { createAuthServerClient } from '../auth/server';
import { getCatalogData } from '../data/catalog';
import {
  CardInputError,
  parseCardRequest,
  parseCatalogCard,
  text,
} from './validation';

export interface CardActionResult {
  ok: boolean;
  error?: string;
  field?: string;
}
function refresh() {
  for (const path of [
    '/account/card-requests',
    '/admin/card-requests',
    '/results',
    '/compare',
    '/account/current-cards',
  ])
    revalidatePath(path);
}
export async function submitCardRequestAction(
  form: FormData,
): Promise<CardActionResult> {
  try {
    const auth = await createAuthServerClient();
    const {
      data: { user },
      error: authError,
    } = await auth.auth.getUser();
    if (authError || !user)
      return { ok: false, error: 'Please sign in to request a card.' };
    const input = parseCardRequest(form);
    const { error } = await auth.rpc('submit_card_request', {
      p_card_name: input.cardName,
      p_issuer: input.issuer,
      p_application_url: input.applicationUrl,
      p_comments: input.comments,
    });
    if (error)
      return {
        ok: false,
        error: 'Unable to submit your request. Please try again.',
      };
    refresh();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof CardInputError
          ? error.message
          : 'Unable to submit your request. Please try again.',
      field: error instanceof CardInputError ? error.field : undefined,
    };
  }
}
export async function reviewCardRequestAction(
  form: FormData,
): Promise<CardActionResult> {
  try {
    const auth = await createAuthServerClient();
    const {
      data: { user },
      error: authError,
    } = await auth.auth.getUser();
    if (authError || !user)
      return { ok: false, error: 'Please sign in to review requests.' };
    const { data: admin, error: adminError } = await auth.rpc('is_admin');
    if (adminError || admin !== true)
      return { ok: false, error: 'Admin access is required.' };
    const requestId = Number(text(form, 'request_id'));
    const decision = text(form, 'decision');
    if (
      !Number.isSafeInteger(requestId) ||
      requestId <= 0 ||
      !['publish', 'link', 'reject'].includes(decision)
    )
      return { ok: false, error: 'Invalid request or decision.' };
    const note = text(form, 'decision_note');
    if (note.length > 2000 || (decision === 'reject' && !note))
      return {
        ok: false,
        error: 'Enter a decision note (up to 2,000 characters).',
        field: 'decision_note',
      };
    let card = null;
    let existingId = null;
    if (decision === 'publish') {
      const catalog = await getCatalogData();
      card = {
        ...parseCatalogCard(
          form,
          new Set(catalog.rewardCategories.map((c) => c.category_id)),
          new Set(catalog.filters.map((f) => f.filter_id)),
        ),
        verified: true,
      };
    }
    if (decision === 'link') {
      existingId = Number(text(form, 'existing_card_id'));
      if (!Number.isSafeInteger(existingId) || existingId <= 0)
        return {
          ok: false,
          error: 'Choose an existing active card.',
          field: 'existing_card_id',
        };
    }
    const { error } = await auth.rpc('review_card_request', {
      p_request_id: requestId,
      p_decision: decision,
      p_card: card,
      p_existing_card_id: existingId,
      p_note: note || null,
    });
    if (error)
      return {
        ok: false,
        error: error.message.includes('already reviewed')
          ? 'Another admin already reviewed this request. Refresh the page.'
          : error.code === '23505'
            ? 'That slug or reward category already exists. Check the card details or link an existing card.'
            : 'Unable to review this request. Check the card details and try again.',
      };
    refresh();
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof CardInputError
          ? error.message
          : 'Unable to review this request. Please try again.',
      field: error instanceof CardInputError ? error.field : undefined,
    };
  }
}
