'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  submitCardRequestAction,
  type CardActionResult,
} from '../lib/card-requests/actions';

export function CardRequestForm() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<CardActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    if (!pending && result?.field)
      form.current
        ?.querySelector<HTMLElement>(`[name="${result.field}"]`)
        ?.focus();
  }, [pending, result]);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setResult(null);
    startTransition(async () => {
      try {
        const response = await submitCardRequestAction(data);
        setResult(response);
        if (response.ok) {
          form.current?.reset();
          router.refresh();
        }
      } catch {
        setResult({
          ok: false,
          error: 'Unable to submit your request. Please try again.',
        });
      }
    });
  }
  const fields = [
    ['issuer', 'Card issuer', 'e.g. American Express', 50],
    ['card_name', 'Card name', 'e.g. Gold Card', 100],
    ['application_url', 'Card application link', 'https://', 255],
  ] as const;
  return (
    <form className="request-panel request-form" onSubmit={submit} ref={form}>
      <fieldset disabled={pending}>
        {fields.map(([name, label, placeholder, max]) => (
          <div className="request-field" key={name}>
            <label htmlFor={name}>{label}</label>
            <input
              id={name}
              name={name}
              placeholder={placeholder}
              maxLength={max}
              required
              type={name === 'application_url' ? 'url' : 'text'}
              aria-invalid={result?.field === name}
              aria-describedby={
                result?.field === name
                  ? 'request-error'
                  : name === 'application_url'
                    ? 'application-help'
                    : undefined
              }
            />
            {name === 'application_url' ? (
              <small id="application-help">
                Use the official application page from the card issuer.
              </small>
            ) : null}
            {result?.field === name ? (
              <span className="form-error" id="request-error" role="alert">
                {result.error}
              </span>
            ) : null}
          </div>
        ))}
        <label>
          Card description (optional)
          <textarea
            name="comments"
            rows={4}
            maxLength={2000}
            placeholder="Tell us about the card’s rewards, benefits, or annual fee."
            aria-invalid={result?.field === 'comments'}
            aria-describedby={
              result?.field === 'comments' ? 'request-error' : undefined
            }
          />
        </label>
        {result?.error && (!result.field || result.field === 'comments') ? (
          <p className="form-error" role="alert" id="request-error">
            {result.error}
          </p>
        ) : null}
        <div className="request-actions">
          <Link href="/account/current-cards" className="secondary-action">
            Cancel
          </Link>
          <button className="primary-action" type="submit">
            {pending ? 'Submitting…' : 'Submit card'}
          </button>
        </div>
      </fieldset>
      {result?.ok ? (
        <p role="status">
          Your request was submitted. You can track its status below.
        </p>
      ) : null}
    </form>
  );
}
