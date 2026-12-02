export class CardInputError extends Error {
  constructor(
    public field: string,
    message: string,
  ) {
    super(message);
  }
}
export function text(form: FormData, field: string): string {
  const value = form.get(field);
  return typeof value === 'string' ? value.trim() : '';
}
function fail(field: string, message: string): never {
  throw new CardInputError(field, message);
}
function required(form: FormData, field: string, label: string, max: number) {
  const value = text(form, field);
  if (!value || value.length > max)
    fail(field, `Enter ${label} (up to ${max} characters).`);
  return value;
}
export function httpsUrl(value: string, field: string): string {
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      /\s/u.test(value) ||
      value.length > 255 ||
      !/^https:\/\/[a-z\d][a-z\d.-]*(?::\d{1,5})?(?:[/?#][^\s]*)?$/iu.test(
        value,
      )
    )
      throw new Error();
    return value.replace(/^https:/iu, 'https:');
  } catch {
    return fail(
      field,
      'Enter a valid HTTPS URL without a username or password (up to 255 characters).',
    );
  }
}
export function parseCardRequest(form: FormData) {
  const cardName = required(form, 'card_name', 'a card name', 100);
  const issuer = required(form, 'issuer', 'an issuer', 50);
  const applicationUrl = httpsUrl(
    text(form, 'application_url'),
    'application_url',
  );
  const comments = text(form, 'comments') || null;
  if (comments && comments.length > 2000)
    fail('comments', 'Description must be 2,000 characters or fewer.');
  return { cardName, issuer, applicationUrl, comments };
}
function number(
  form: FormData,
  field: string,
  mandatory = false,
  max = 99999999.99,
) {
  const raw = text(form, field);
  if (!raw && !mandatory) return null;
  const value = Number(raw);
  if (!raw || !Number.isFinite(value) || value < 0 || value > max)
    fail(
      field,
      `Enter a valid nonnegative value for ${field.replaceAll('_', ' ')}.`,
    );
  return value;
}
function choice(
  form: FormData,
  field: string,
  values: string[],
  optional = false,
) {
  const value = text(form, field);
  if (!value && optional) return null;
  if (!values.includes(value))
    fail(field, `Choose ${field.replaceAll('_', ' ')}.`);
  return value;
}
export function parseCatalogCard(
  form: FormData,
  categories: ReadonlySet<number>,
  filters: ReadonlySet<number>,
) {
  const request = parseCardRequest(form);
  const slug = required(form, 'slug', 'a URL slug', 160);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug))
    fail('slug', 'Use lowercase letters, numbers, and single hyphens.');
  if (form.get('verified') !== 'on')
    fail(
      'verified',
      'Confirm that you checked the issuer’s current information.',
    );
  const rewardType = choice(form, 'reward_type', [
    'none',
    'cashback',
    'points',
    'miles',
  ]);
  const pointValue = number(
    form,
    'point_value_cents',
    rewardType === 'points' || rewardType === 'miles',
    999.999,
  );
  if (
    (rewardType === 'points' || rewardType === 'miles') &&
    (!pointValue || pointValue <= 0)
  )
    fail('point_value_cents', 'Enter a positive point value in cents.');
  const rewards = [...categories].flatMap((id) => {
    if (!text(form, `reward_rate_${id}`)) return [];
    const cap = number(form, `spend_cap_${id}`);
    const period = choice(
      form,
      `cap_period_${id}`,
      ['month', 'quarter', 'year'],
      true,
    );
    if ((cap !== null) !== (period !== null) || cap === 0)
      fail(
        `spend_cap_${id}`,
        'Supply a positive spending cap and its period together.',
      );
    const notes = text(form, `notes_${id}`);
    if (notes.length > 2000)
      fail(`notes_${id}`, 'Reward notes must be 2,000 characters or fewer.');
    return [
      {
        category_id: id,
        reward_rate: number(form, `reward_rate_${id}`, true, 99.99),
        spend_cap: cap,
        cap_period: period,
        rate_after_cap: number(form, `rate_after_cap_${id}`, false, 99.99),
        notes: notes || null,
      },
    ];
  });
  if (rewardType !== 'none' && !rewards.length)
    fail('rewards', 'Enter at least one reward category rate.');
  if (rewardType === 'none' && rewards.length)
    fail('rewards', 'Remove reward rates for a card with no rewards.');
  const filterIds = [...new Set(form.getAll('filter_id').map(Number))];
  if (filterIds.some((id) => !filters.has(id)))
    fail('filter_id', 'Choose valid catalog filters.');
  const intro = text(form, 'intro_offer');
  if (intro.length > 255)
    fail('intro_offer', 'Intro offer must be 255 characters or fewer.');
  const benefits = text(form, 'benefits')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  if (benefits.length > 30 || benefits.some((s) => s.length > 1000))
    fail('benefits', 'Enter up to 30 benefits, each up to 1,000 characters.');
  const secured = form.get('is_secured') === 'on';
  return {
    issuer: request.issuer,
    card_name: request.cardName,
    apply_url: request.applicationUrl,
    description: request.comments,
    slug,
    network: choice(
      form,
      'network',
      ['visa', 'mastercard', 'amex', 'discover'],
      true,
    ),
    annual_fee: number(form, 'annual_fee', true),
    annual_fee_waived_first_year:
      form.get('annual_fee_waived_first_year') === 'on',
    one_time_fee: number(form, 'one_time_fee'),
    monthly_fee: number(form, 'monthly_fee'),
    foreign_transaction_fee_percent: number(
      form,
      'foreign_transaction_fee_percent',
      false,
      999.99,
    ),
    is_secured: secured,
    security_deposit_min: number(form, 'security_deposit_min', secured),
    intro_offer: intro || null,
    image_url: text(form, 'image_url')
      ? httpsUrl(text(form, 'image_url'), 'image_url')
      : null,
    reward_type: rewardType,
    point_value_cents: pointValue || null,
    credit_level_required: choice(form, 'credit_level_required', [
      'none',
      'fair',
      'good',
      'excellent',
    ]),
    source_url: httpsUrl(text(form, 'source_url'), 'source_url'),
    rewards,
    filter_ids: filterIds,
    benefits,
  };
}
export type CatalogCardInput = ReturnType<typeof parseCatalogCard>;
