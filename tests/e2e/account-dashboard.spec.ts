import { expect, test } from '@playwright/test';

test('a signed-in user can open rewards without saved survey answers', async ({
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
  expect(runtimeErrors).toEqual([]);
});
