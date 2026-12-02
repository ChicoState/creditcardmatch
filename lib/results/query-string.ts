const FILTER_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ResultsMode = 'browse' | 'survey' | 'saved';

function uniqueValidSlugs(slugs: string[]): string[] {
  return [
    ...new Set(
      slugs
        .map((slug) => slug.trim())
        .filter((slug) => FILTER_SLUG_PATTERN.test(slug)),
    ),
  ];
}

export function parseFilterSlugs(
  value: string | string[] | null | undefined,
): string[] {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  return uniqueValidSlugs(values.flatMap((part) => part.split(',')));
}

export function parseResultsMode(
  value: string | null | undefined,
): ResultsMode {
  return value === 'survey' || value === 'saved' ? value : 'browse';
}

export function parseIncludeCurrentCards(
  value: string | null | undefined,
): boolean {
  return value === '1';
}

export function buildResultsHref(
  filterSlugs: string[],
  mode: ResultsMode = 'browse',
  includeCurrentCards = false,
): string {
  const normalizedSlugs = uniqueValidSlugs(filterSlugs);
  const queryParts = [
    mode === 'browse' ? '' : `mode=${mode}`,
    includeCurrentCards ? 'include-current-cards=1' : '',
    normalizedSlugs.length > 0
      ? `filters=${normalizedSlugs.map(encodeURIComponent).join(',')}`
      : '',
  ].filter(Boolean);

  return queryParts.length > 0
    ? `/results?${queryParts.join('&')}`
    : '/results';
}

export function addFilterSlug(
  activeFilters: string[],
  filterSlug: string,
): string[] {
  return uniqueValidSlugs([...activeFilters, filterSlug]);
}

export function removeFilterSlug(
  activeFilters: string[],
  filterSlug: string,
): string[] {
  return activeFilters.filter((activeFilter) => activeFilter !== filterSlug);
}
