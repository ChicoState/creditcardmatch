import { expect, test } from '@playwright/test';

test.describe.serial('username authentication', () => {
  const username = `E2E_${Date.now().toString(36)}`;
  const password = 'matchtest1';

  test('signup, session header, logout, and login', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByLabel('Username')).toBeVisible();
    await expect(
      page.getByText('At least 8 characters and one digit.'),
    ).toBeVisible();

    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL('/');
    const accountMenuTrigger = page.locator(
      'summary[aria-label="Open account menu"]',
    );
    await accountMenuTrigger.click();
    const accountMenu = page.getByRole('group', { name: 'Account menu' });
    await expect(
      accountMenu.getByText(username, { exact: true }),
    ).toBeVisible();
    await expect(
      accountMenu.getByRole('button', { name: 'Log out' }),
    ).toBeVisible();

    await page
      .getByRole('heading', { name: "Find the card that's right for you!" })
      .click();
    await expect(accountMenu).toBeHidden();
    await accountMenuTrigger.click();
    await accountMenu.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();

    await page.getByRole('link', { name: 'Login' }).click();
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Login' }).click();

    // Direct login uses safeNextPath's default from lib/auth: /results.
    await expect(page).toHaveURL('/results');
    await accountMenuTrigger.click();
    await expect(
      accountMenu.getByText(username, { exact: true }),
    ).toBeVisible();
  });

  test('wrong credentials show a generic error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill('wrongpass1');
    await page.getByRole('button', { name: 'Login' }).click();

    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: /invalid username or password/i }),
    ).toHaveText('Invalid username or password.');
  });
});
