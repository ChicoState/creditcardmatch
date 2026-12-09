import { expect, type Locator, test } from '@playwright/test';

async function expectEveryCardToExplain(
  cards: Locator,
  expectedExplanation: string,
) {
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    await expect(cards.nth(index)).toContainText(expectedExplanation);
  }
}

async function completeSurvey(
  page: import('@playwright/test').Page,
  {
    annualFee = 'Yes',
    creditScore = 'Good (670–739)',
    grocerySpend = '425',
    primaryGoal = 'Cash back',
  }: {
    annualFee?: 'Yes' | 'No';
    creditScore?: string;
    grocerySpend?: string;
    primaryGoal?: string;
  } = {},
) {
  await page.getByLabel('$60,001–$80,000').check();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel(creditScore).check();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel(primaryGoal).check();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel('Groceries and supermarkets').check();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel('Groceries and supermarkets').fill(grocerySpend);
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByLabel(annualFee, { exact: true }).check();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Review answers' }).click();
}

test('issue #2: a visitor can browse a non-empty active catalog', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'See card catalog' }).click();

  await expect(
    page.getByRole('heading', { name: 'Card Catalog' }),
  ).toBeVisible();
  await expect(page.locator('article.result-card').first()).toBeVisible();
  await expect(page.getByText(/^[1-9]\d* matches?$/)).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Missing a card/ }),
  ).toHaveAttribute('href', '/account/card-requests');
});

test('mobile homepage keeps navigation and all category shortcuts visible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  const navigation = page.getByRole('navigation', {
    name: 'Primary navigation',
  });
  for (const name of ['Survey', 'Card Catalog', 'Credit Card FAQ', 'Legal']) {
    await expect(
      navigation.getByRole('link', { name, exact: true }),
    ).toBeVisible();
  }

  const main = page.getByRole('main');
  const categories = [
    ['Popular cards', 'popular-cards'],
    ['Travel cards', 'travel-focus'],
    ['Gas cards', 'gas-focus'],
    ['Cashback cards', 'cashback'],
  ];
  for (const [name, slug] of categories) {
    const link = main.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', `/results?filters=${slug}`);
  }
  await expect(main.getByRole('link', { name: /Dining/ })).toHaveCount(0);
  const faq = await main
    .getByRole('link', { name: 'Credit Card FAQ' })
    .boundingBox();
  const legal = await main
    .getByRole('link', { name: 'Legal', exact: true })
    .boundingBox();
  expect(legal!.y).toBeGreaterThan(faq!.y);
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(375);
});

test('numeric and slug card links target the same catalog card', async ({
  page,
}) => {
  await page.goto('/results');
  const card = page.locator('article.result-card').last();
  const numericId = await card.getAttribute('id');
  const slugId = await card.locator('.catalog-card-anchor').getAttribute('id');
  expect(numericId).toBeTruthy();
  expect(slugId).toBeTruthy();

  for (const id of [numericId, slugId]) {
    await page.goto(`/results#${id}`);
    await expect(page.locator(':target')).toHaveAttribute('id', id!);
    await expect(card).toBeInViewport();
  }
});

test('every visible Apply link uses a secure new-tab destination', async ({
  page,
}) => {
  await page.goto('/results');

  const applyLinks = page.locator('article.result-card .card-issuer a');
  const count = await applyLinks.count();
  expect(count).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const link = applyLinks.nth(index);
    await expect(link).toHaveAttribute('href', /^https:\/\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  }
});

test('issue #3: every shown card matches the active filter', async ({
  page,
}) => {
  await page.goto('/results?filters=popular-cards');

  const activeFilters = page.getByLabel('Active filters');
  await expect(activeFilters.getByText('Popular Cards')).toBeVisible();
  await expectEveryCardToExplain(
    page.locator('article.result-card'),
    'Matches every active filter: Popular Cards.',
  );
});

test('catalog filters for points and miles cards', async ({ page }) => {
  await page.goto('/results');
  await page
    .getByLabel('Add a filter')
    .selectOption({ label: 'Points & Miles' });
  await expect(page).toHaveURL(/\/results\?filters=points-and-miles$/);

  const cards = page.locator('article.result-card');
  await expect(
    cards.filter({ hasText: 'American Express Gold Card' }),
  ).toBeVisible();
  await expect(cards.filter({ hasText: 'Venture Rewards' })).toBeVisible();
  await expect(
    cards.filter({ hasText: 'Blue Cash Everyday Card' }),
  ).toHaveCount(0);
  await expect(cards.filter({ hasText: 'Platinum Secured' })).toHaveCount(0);
  await expectEveryCardToExplain(
    cards,
    'Matches every active filter: Points & Miles.',
  );

  await page
    .getByRole('button', { name: 'Remove Points & Miles filter' })
    .click();
  await expect(
    cards.filter({ hasText: 'Blue Cash Everyday Card' }),
  ).toBeVisible();
});

test('spending focus filters return cards with the matching reward category', async ({
  page,
}) => {
  for (const focus of [
    { slug: 'travel-focus', label: 'Travel Focus' },
    { slug: 'gas-focus', label: 'Gas Focus' },
    { slug: 'dining-food-focus', label: 'Dining & Food Focus' },
  ]) {
    await page.goto(`/results?filters=${focus.slug}`);

    await expect(
      page.getByLabel('Active filters').getByText(focus.label),
    ).toBeVisible();
    await expectEveryCardToExplain(
      page.locator('article.result-card'),
      `Matches every active filter: ${focus.label}.`,
    );
  }
});

test('a visitor can open the credit card FAQ from the home and results pages', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Credit card FAQ' })
    .click();

  await expect(
    page.getByRole('heading', { name: 'Credit card basics' }),
  ).toBeVisible();

  await page.goto('/results');
  await page.getByRole('link', { name: 'Learn credit card basics' }).click();

  await expect(
    page.getByRole('heading', { name: 'Credit card basics' }),
  ).toBeVisible();
});

test('a visitor can open the legal page without a gate', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Legal' }).first().click();

  await expect(
    page.getByRole('heading', { name: 'Before you use a credit card' }),
  ).toBeVisible();
  await expect(page.getByText(/no acknowledgment/i)).not.toBeVisible();

  await page.goto('/results');
  await page.getByRole('link', { name: /read the legal page/i }).click();
  await expect(
    page.getByRole('heading', { name: 'When debt becomes a legal problem' }),
  ).toBeVisible();
});

test('issue #3: a cash-back survey path returns a focused shortlist', async ({
  page,
}) => {
  await page.goto('/survey');
  await completeSurvey(page);
  await page.getByRole('button', { name: 'SEE MY MATCHES' }).click();

  await expect(page).toHaveURL(/\/results\?mode=survey&filters=cashback$/);
  const activeFilters = page.getByLabel('Active filters');
  await expect(activeFilters.getByText('Cashback')).toBeVisible();
  await expect(
    page.locator('article.result-card .match-label-broader-option'),
  ).toHaveCount(0);
  await expectEveryCardToExplain(
    page.locator('article.result-card'),
    'Category match: Groceries and supermarkets.',
  );
});

test('survey cards show their own cap-adjusted rewards before fees', async ({
  page,
}) => {
  await page.goto('/survey');
  await completeSurvey(page, { grocerySpend: '600' });
  await page.getByRole('button', { name: 'SEE MY MATCHES' }).click();

  const everydayCard = page.locator('article.result-card').filter({
    has: page.getByRole('heading', {
      name: 'Blue Cash Everyday Card',
      exact: true,
    }),
  });
  const preferredCard = page.locator('article.result-card').filter({
    has: page.getByRole('heading', {
      name: 'Blue Cash Preferred Card',
      exact: true,
    }),
  });
  await expect(everydayCard.locator('.score-reasons')).toContainText(
    'Estimated annual rewards before fees — $192 for matched spending.',
  );
  await expect(everydayCard.locator('.score-reasons')).toContainText(
    'Groceries cap exceeded ($6,000 per year). $1,200 of annual spending earns 1% after the cap.',
  );
  await expect(preferredCard.locator('.score-reasons')).toContainText(
    'Estimated annual rewards before fees — $372 for matched spending.',
  );
  await expect(
    preferredCard.getByText('Annual fee', { exact: true }),
  ).toBeVisible();
});

test('issue #9: result chips match filters derived from the survey', async ({
  page,
}) => {
  await page.goto('/survey');
  await completeSurvey(page, {
    creditScore: 'No credit history / no score',
    primaryGoal: 'Cash back',
  });
  await page.getByRole('button', { name: 'SEE MY MATCHES' }).click();

  await expect(page).toHaveURL(
    /\/results\?mode=survey&filters=no-credit-history,cashback$/,
  );
  const activeFilters = page.getByLabel('Active filters');
  await expect(activeFilters.getByText('No Credit History')).toBeVisible();
  await expect(activeFilters.getByText('Cashback')).toBeVisible();
  const cards = page.locator('article.result-card');
  await expect(cards.first()).toBeVisible();
  const cardCount = await cards.count();
  // With the seeded catalog, no card that matches these filters overlaps the
  // selected spending categories, so docs/card-ranking.md says every result
  // falls back to a Broader option.
  await expect(
    page.locator('article.result-card .match-label-best-match'),
  ).toHaveCount(0);
  await expect(
    page.locator('article.result-card .match-label-broader-option'),
  ).toHaveCount(cardCount);
  await expectEveryCardToExplain(
    cards,
    'No matching category rewards were found.',
  );
});

test('issue #14: adding No Credit History narrows the cashback list', async ({
  page,
}) => {
  await page.goto('/results?filters=cashback');
  const cards = page.locator('article.result-card');
  const cashbackCount = await cards.count();
  expect(cashbackCount).toBeGreaterThan(0);

  await page
    .getByRole('combobox', { name: 'Add a filter' })
    .selectOption('no-credit-history');

  await expect(page).toHaveURL(
    /\/results\?filters=cashback,no-credit-history$/,
  );
  await expect.poll(() => cards.count()).toBeLessThan(cashbackCount);
  await expectEveryCardToExplain(
    cards,
    'Matches every active filter: Cashback, No Credit History.',
  );
});

test('adding No Annual Fee shows only cards with a $0 annual fee', async ({
  page,
}) => {
  await page.goto('/results');
  await page
    .getByRole('combobox', { name: 'Add a filter' })
    .selectOption('no-annual-fee');

  await expect(page).toHaveURL(/\/results\?filters=no-annual-fee$/);
  await expect(
    page.getByLabel('Active filters').getByText('No Annual Fee'),
  ).toBeVisible();

  const cards = page.locator('article.result-card');
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    const annualFee = cards
      .nth(index)
      .locator('.card-details > div')
      .filter({ hasText: 'Annual fee' })
      .locator('dd');
    await expect(annualFee).toHaveText('$0');
  }
});

test('declining annual fees in the survey shows the No Annual Fee chip', async ({
  page,
}) => {
  await page.goto('/survey');
  await completeSurvey(page, {
    annualFee: 'No',
    primaryGoal: 'Points & Miles',
  });
  await page.getByRole('button', { name: 'SEE MY MATCHES' }).click();

  await expect(
    page.getByLabel('Active filters').getByText('No Annual Fee'),
  ).toBeVisible();
});

test('hides a recently added current card from survey recommendations', async ({
  page,
}) => {
  const username = `Roster_${Date.now().toString(36)}`;
  await page.goto('/signup');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill('roster-test1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/survey');
  await completeSurvey(page);
  await page.getByRole('button', { name: 'SEE MY MATCHES' }).click();
  await expect(page.locator('article.result-card').first()).toBeVisible();
  const cardName = await page
    .locator('article.result-card h2')
    .first()
    .textContent();
  expect(cardName).toBeTruthy();

  await page.goto('/account/current-cards');
  await page.getByRole('button', { name: 'Browse card catalog' }).click();
  await page.getByPlaceholder('Search cards').fill(cardName ?? '');
  await page
    .getByRole('button', { name: new RegExp(`${cardName}, not selected`) })
    .click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(
    page.getByRole('heading', { name: cardName ?? '' }),
  ).toBeVisible();

  await page.goto('/results');
  await expect(page.getByRole('heading', { name: cardName ?? '' })).toHaveCount(
    0,
  );
  const includeCurrentCards = page.getByRole('button', {
    name: 'Show Owned Cards',
  });
  await includeCurrentCards.click();
  await expect(page).toHaveURL(/\/results\?include-current-cards=1$/);
  await expect(includeCurrentCards).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('heading', { name: cardName ?? '' }),
  ).toBeVisible();

  await page.goto('/results?mode=survey&filters=cashback');
  await expect(page.getByRole('heading', { name: cardName ?? '' })).toHaveCount(
    0,
  );
  await expect(page.locator('article.result-card').first()).toBeVisible();
});
