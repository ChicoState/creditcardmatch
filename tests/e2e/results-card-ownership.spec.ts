import { expect, test } from '@playwright/test';

test('toggles ownership across catalog and survey results', async ({
  page,
}) => {
  await page.goto('/signup');
  await page
    .getByLabel('Username', { exact: true })
    .fill(`Owned_${Date.now().toString(36)}`);
  await page.getByLabel('Password', { exact: true }).fill('roster-test1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/survey');
  const next = page.getByRole('button', { name: 'Next question' });
  await page.getByLabel('$60,001–$80,000').check();
  await next.click();
  await page.getByLabel('Good (670–739)').check();
  await next.click();
  await page.getByLabel('Cash back').check();
  await next.click();
  await page.getByLabel('Groceries and supermarkets').check();
  await next.click();
  await page.getByLabel('Groceries and supermarkets').fill('425');
  await next.click();
  await page.getByLabel('Yes', { exact: true }).check();
  await next.click();
  await page.getByRole('button', { name: 'Review answers' }).click();
  await page.getByRole('button', { name: 'SAVE ANSWERS' }).click();
  await expect(page).toHaveURL(
    /\/results\?mode=survey&filters=cashback&saved=1$/,
  );
  await expect(
    page.getByText('Selected spending categories influenced this ranking.'),
  ).toBeAttached();

  const toggle = page.getByRole('button', { name: 'Show Owned Cards' });
  const cards = page.locator('article.result-card');
  const cardName = await cards
    .first()
    .getByRole('heading', { level: 2 })
    .innerText();
  const target = cards.filter({
    has: page.getByRole('heading', { name: cardName, exact: true }),
  });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(target.getByText('Not Owned', { exact: true })).toBeVisible();
  await target
    .getByRole('button', { name: `Bookmark ${cardName}`, exact: true })
    .click();
  const bookmark = target.getByRole('button', {
    name: `Remove ${cardName} from bookmarks`,
    exact: true,
  });
  await expect(bookmark).toBeEnabled();
  await expect(
    page.getByText('Card bookmarked', { exact: true }),
  ).toBeVisible();
  const bookmarksLink = page.getByRole('link', {
    name: 'View bookmarks',
    exact: true,
  });
  await expect(bookmarksLink).toHaveAttribute('href', '/bookmarks');
  await page.getByRole('button', { name: 'Dismiss card confirmation' }).click();
  await expect(bookmarksLink).toHaveCount(0);
  await expect(target.getByText('Not Owned', { exact: true })).toBeVisible();

  const catalogLink = page.getByRole('link', {
    name: 'Card Catalog',
    exact: true,
  });
  await catalogLink.click();
  await expect(target).toBeVisible();
  await target
    .getByRole('button', {
      name: `Not Owned: add ${cardName} to Owned Cards`,
      exact: true,
    })
    .press('Space');
  await expect(target).toHaveCount(0);
  await expect(
    page.getByText('Added to owned cards', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'View owned cards', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Owned Cards' }),
  ).toBeVisible();
  const roster = page.getByRole('region', { name: 'Cards you have' });
  const rosterCard = roster.getByRole('listitem').filter({
    has: page.getByRole('heading', { name: cardName, exact: true }),
  });
  await expect(
    rosterCard.getByRole('button', { name: 'Remove', exact: true }),
  ).toBeEnabled();

  await catalogLink.click();
  for (const path of [
    '/results',
    '/results?mode=survey&filters=cashback',
    '/results?mode=saved',
  ]) {
    if (path !== '/results') await page.goto(path);
    await expect(page).toHaveURL(path);
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(target).toHaveCount(0);
    await expect(
      cards.getByText('Not Owned', { exact: true }).first(),
    ).toBeVisible();

    await toggle.focus();
    await toggle.press('Space');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(target.getByText('Owned Card', { exact: true })).toBeVisible();
    await expect(bookmark).toHaveAttribute('aria-pressed', 'true');

    await toggle.click();
    await expect(target).toHaveCount(0);
  }

  await catalogLink.click();
  await toggle.click();
  await target
    .getByRole('button', {
      name: `Owned Card: remove ${cardName} from Owned Cards`,
    })
    .click();
  await expect(target.getByText('Not Owned', { exact: true })).toBeVisible();
  await expect(bookmark).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/account/current-cards');
  await expect(rosterCard).toHaveCount(0);
  await catalogLink.click();
  await expect(target.getByText('Not Owned', { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(toggle).toBeVisible();
  await toggle.scrollIntoViewIfNeeded();
  await expect(toggle).toBeInViewport({ ratio: 1 });
});
