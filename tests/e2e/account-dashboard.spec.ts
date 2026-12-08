import { expect, test } from '@playwright/test';

test('a signed-in user can get category card suggestions without saved survey answers', async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.goto('/signup');
  await page
    .getByLabel('Username', { exact: true })
    .fill(`Rewards_${Date.now().toString(36)}`);
  await page.getByLabel('Password', { exact: true }).fill('rewardstest1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  const response = await page.goto('/account/dashboard');
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'Make every card count.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Estimated annual rewards earned' }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Edit categories', exact: true })
    .click();
  await expect(
    page.getByRole('group', { name: 'Edit categories' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Make every card count.' }),
  ).toBeVisible();

  await page.goto('/account/current-cards');
  await page.getByRole('button', { name: 'Browse card catalog' }).click();
  await page.getByPlaceholder('Search cards').fill('Blue Cash Everyday Card');
  await page
    .getByRole('button', { name: 'Blue Cash Everyday Card, not selected' })
    .click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(
    page.getByRole('heading', { name: 'Blue Cash Everyday Card' }),
  ).toBeVisible();

  await page.goto('/account/dashboard');
  await page.getByRole('button', { name: 'Edit categories' }).click();
  await page
    .getByRole('spinbutton', { name: 'Groceries monthly spending' })
    .fill('600');
  await page
    .getByRole('spinbutton', { name: 'Streaming monthly spending' })
    .fill('50');
  await page.getByRole('button', { name: 'Save category settings' }).click();
  await expect(page.getByRole('row', { name: /Groceries/ })).toContainText(
    'Blue Cash Everyday Card',
  );
  await page.getByRole('button', { name: 'Recommend cards' }).click();
  const recommendation = page.getByRole('listitem').filter({
    has: page.getByRole('link', {
      name: 'View Blue Cash Preferred Card details',
    }),
  });
  await expect(recommendation).toContainText(
    'Suggested instead of Blue Cash Everyday Card for Groceries.',
  );
  await expect(recommendation).toContainText('Suggested for Streaming.');
  expect(runtimeErrors).toEqual([]);
});
