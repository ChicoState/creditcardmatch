import type { CatalogCard } from '../lib/catalog/types';

export function isHttpsApplyUrl(
  url: string | null,
): url is `https://${string}` {
  return Boolean(url && url.trim() && url.startsWith('https://'));
}

export function ApplyLink({
  card,
  inline = false,
}: {
  card: CatalogCard;
  inline?: boolean;
}) {
  if (!isHttpsApplyUrl(card.applyUrl)) return inline ? card.issuer : null;

  return (
    <a
      aria-label={`Apply for ${card.cardName} on ${card.issuer}'s site (opens in a new tab)`}
      className={inline ? undefined : 'secondary-action apply-link'}
      href={card.applyUrl}
      rel="noopener noreferrer"
      target="_blank"
    >
      {inline ? (
        <>
          {card.issuer}{' '}
          <span aria-hidden="true" className="apply-link-icon">
            ↗
          </span>
        </>
      ) : (
        <>Apply on {card.issuer}&apos;s site</>
      )}
    </a>
  );
}
