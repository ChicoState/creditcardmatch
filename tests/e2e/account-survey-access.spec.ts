import { expect, test } from '@playwright/test';

test('survey and account details open when saved answers cannot be preloaded', async ({
  page,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));

  await page.goto('/account');
  await expect(page).toHaveURL('/login');
  await page.goto('/survey');
  await expect(
    page.getByRole('heading', { name: 'Tell us what matters to you' }),
  ).toBeVisible();

  await page.goto('/signup');
  await page
    .getByLabel('Username', { exact: true })
    .fill(`Access_${Date.now().toString(36)}`);
  await page.getByLabel('Password', { exact: true }).fill('accesstest1');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');

  const surveyResponse = await page.goto('/survey');
  expect(surveyResponse?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'Tell us what matters to you' }),
  ).toBeVisible();
  await page.getByLabel('$40,001–$60,000').click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await expect(page.getByText('Question 2 of 7')).toBeVisible();

  const accountResponse = await page.goto('/account');
  expect(accountResponse?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { name: 'Account details' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Change password' }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Account details' }),
  ).toBeVisible();
  expect(runtimeErrors).toEqual([]);
});
