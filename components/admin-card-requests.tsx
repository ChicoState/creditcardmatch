'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { CardRequest } from '../lib/card-requests/types';
import type { CatalogSnapshot } from '../lib/catalog/types';
import {
  reviewCardRequestAction,
  type CardActionResult,
} from '../lib/card-requests/actions';
import { CardCatalogEditor } from './card-catalog-editor';

export function AdminCardRequests({
  requests,
  catalog,
  status,
  count,
  page,
}: {
  requests: CardRequest[];
  catalog: CatalogSnapshot;
  status: string;
  count: number;
  page: number;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [decision, setDecision] = useState('publish');
  const [result, setResult] = useState<CardActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const request = requests.find((item) => item.request_id === selected);
  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    function navigate(event: MouseEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest('a[href]') &&
        !window.confirm('Discard your unsaved card details?')
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [dirty]);
  useEffect(() => {
    if (pending || !result?.error) return;
    const element = result.field
      ? form.current?.elements.namedItem(result.field)
      : null;
    if (element instanceof HTMLElement) {
      let parent = element.parentElement;
      while (parent) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        parent = parent.parentElement;
      }
      element.focus();
    } else form.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [pending, result]);
  function choose(id: number) {
    if (
      id === selected ||
      (dirty && !window.confirm('Discard your unsaved card details?'))
    )
      return;
    setSelected(id);
    setDirty(false);
    setDecision('publish');
    setResult(null);
  }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setResult(null);
    startTransition(async () => {
      try {
        const response = await reviewCardRequestAction(data);
        setResult(response);
        if (response.ok) {
          setDirty(false);
          setSelected(null);
          router.refresh();
        }
      } catch {
        setResult({
          ok: false,
          error: 'Unable to review this request. Please try again.',
        });
      }
    });
  }
  return (
    <>
      <nav className="review-tabs" aria-label="Request status">
        {['pending', 'approved', 'rejected'].map((value) => (
          <Link
            key={value}
            href={`?status=${value}`}
            aria-current={status === value ? 'page' : undefined}
          >
            {value}
          </Link>
        ))}
      </nav>
      {result?.ok ? <p role="status">Request reviewed successfully.</p> : null}
      <div className="review-layout">
        <aside className="request-panel review-queue" aria-label="Submissions">
          <h2>
            Submissions <span>{count}</span>
          </h2>
          <ul>
            {requests.map((item) => (
              <li key={item.request_id}>
                <button
                  disabled={pending}
                  type="button"
                  aria-pressed={selected === item.request_id}
                  onClick={() => choose(item.request_id)}
                >
                  <strong>{item.card_name}</strong>
                  <small>{item.issuer}</small>
                </button>
              </li>
            ))}
          </ul>
          <p>Select a submission to review</p>
          <nav aria-label="Submission pages" className="request-actions">
            {page > 1 ? (
              <Link href={`?status=${status}&page=${page - 1}`}>Previous</Link>
            ) : null}
            {page * 25 < count ? (
              <Link href={`?status=${status}&page=${page + 1}`}>Next</Link>
            ) : null}
          </nav>
        </aside>
        <section
          className={`request-panel review-detail${!request ? ' review-detail--empty' : ''}`}
          aria-label="Submission details"
        >
          {!request ? (
            <div>
              <h2>
                {requests.length
                  ? 'Select a submission to review'
                  : status === 'pending'
                    ? 'No submissions awaiting review'
                    : `No ${status} submissions`}
              </h2>
              <p>New cards submitted from Request a card will appear here.</p>
            </div>
          ) : (
            <>
              <header className="review-original">
                <p className="eyebrow">
                  Original submission · {request.status}
                </p>
                <h2>{request.card_name}</h2>
                <p>
                  {request.issuer} ·{' '}
                  {new Date(request.created_at).toLocaleDateString('en-US', {
                    timeZone: 'UTC',
                  })}
                </p>
                <p>{request.comments || 'No description supplied.'}</p>
                {request.application_url ? (
                  <p className="request-url">
                    Application URL: {request.application_url}
                  </p>
                ) : (
                  <p>
                    No application link supplied. Enter one before publishing.
                  </p>
                )}
                {request.reward_types.length ? (
                  <p>
                    Previously requested categories:{' '}
                    {request.reward_types.join(', ')}
                  </p>
                ) : null}
              </header>
              {request.status !== 'pending' ? (
                <>
                  <p>{request.decision_note}</p>
                  {request.published_card_id ? (
                    <Link href={`/results#card-${request.published_card_id}`}>
                      View in catalog
                    </Link>
                  ) : null}
                </>
              ) : (
                <form
                  onSubmit={submit}
                  onChange={() => setDirty(true)}
                  ref={form}
                  key={request.request_id}
                >
                  <fieldset disabled={pending} className="review-form">
                    <input
                      type="hidden"
                      name="request_id"
                      value={request.request_id}
                    />
                    <label>
                      Decision
                      <select
                        name="decision"
                        value={decision}
                        onChange={(event) => setDecision(event.target.value)}
                      >
                        <option value="publish">Publish a new card</option>
                        <option value="link">Link existing card</option>
                        <option value="reject">Reject request</option>
                      </select>
                    </label>
                    <div hidden={decision !== 'publish'}>
                      <fieldset
                        disabled={decision !== 'publish'}
                        className="review-form"
                      >
                        <CardCatalogEditor
                          request={request}
                          catalog={catalog}
                        />
                      </fieldset>
                    </div>
                    {decision === 'link' ? (
                      <label>
                        Existing active card
                        <select
                          name="existing_card_id"
                          required
                          defaultValue=""
                        >
                          <option value="">Choose a card…</option>
                          {catalog.creditCards
                            .filter((card) => card.is_active)
                            .map((card) => (
                              <option key={card.card_id} value={card.card_id}>
                                {card.issuer} — {card.card_name}
                              </option>
                            ))}
                        </select>
                      </label>
                    ) : null}
                    <label>
                      Decision note{' '}
                      {decision === 'reject'
                        ? '(required)'
                        : '(optional, visible to requester)'}
                      <textarea
                        name="decision_note"
                        maxLength={2000}
                        required={decision === 'reject'}
                        rows={3}
                      />
                    </label>
                    {result?.error ? (
                      <p className="form-error" role="alert" tabIndex={-1}>
                        {result.error}
                      </p>
                    ) : null}
                    <div className="request-actions">
                      <button
                        className={
                          decision === 'reject'
                            ? 'secondary-action'
                            : 'primary-action'
                        }
                        type="submit"
                      >
                        {pending
                          ? 'Saving…'
                          : decision === 'publish'
                            ? 'Approve and publish'
                            : decision === 'link'
                              ? 'Approve and link card'
                              : 'Reject request'}
                      </button>
                    </div>
                  </fieldset>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
