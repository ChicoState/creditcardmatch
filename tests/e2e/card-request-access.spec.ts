import { expect, test } from '@playwright/test';

test('card request form opens independently of request history', async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await page.goto('/signup');
  await page
    .getByLabel('Username', { exact: true })
    .fill(`RequestAccess_${Date.now().toString(36)}`);
  await page.getByLabel('Password', { exact: true }).fill('requestaccess1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  const response = await page.goto('/account/card-requests');
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'Enter a card and its details' }),
  ).toBeVisible();
  await expect(page.getByLabel('Card issuer', { exact: true })).toBeEnabled();
  await expect(page.getByLabel('Card name', { exact: true })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Submit card' })).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Enter a card and its details' }),
  ).toBeVisible();
  expect(runtimeErrors).toEqual([]);
});
