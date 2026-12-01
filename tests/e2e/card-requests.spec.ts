import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { loadEnvConfig } from '@next/env';
import { encodeUsernameAsEmail } from '../../lib/auth/validation';

loadEnvConfig(process.cwd());
// This suite requires the reviewed publishing migration on an isolated local stack.
// It never promotes real users or targets a remote Supabase project.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const local = url && ['localhost', '127.0.0.1'].includes(new URL(url).hostname);

test('card request is reviewed, published, and visible in owner history', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(90_000);
  test.skip(
    !local ||
      !key ||
      !baseURL ||
      !['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname),
    'Requires a local app, local Supabase and a server-only test key.',
  );
  const service = createClient(url!, key!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const stamp = Date.now().toString(36);
  const password = 'Cardrequesttest123';
  const userIds: string[] = [];
  const cardName = `Requested ${stamp}`;
  let publishedId: number | undefined;
  let adminContext: Awaited<ReturnType<typeof browser.newContext>> | undefined;
  try {
    const accounts = [];
    for (const role of ['User', 'Admin']) {
      const username = `${role}_${stamp}`;
      const { data, error } = await service.auth.admin.createUser({
        email: encodeUsernameAsEmail(username),
        password,
        email_confirm: true,
        user_metadata: { username },
      });
      if (error) throw new Error('Unable to create local test account.');
      userIds.push(data.user.id);
      accounts.push(username);
    }
    const { error: membershipError } = await service
      .from('app_admins')
      .insert({ user_id: userIds[1] });
    if (membershipError) throw new Error('Unable to set up local test admin.');
    async function login(target: typeof page, username: string) {
      await target.goto('/login');
      await target.getByLabel('Username', { exact: true }).fill(username);
      await target.getByLabel('Password', { exact: true }).fill(password);
      await target.getByRole('button', { name: 'Login', exact: true }).click();
      await expect(target).toHaveURL('/results');
    }
    await login(page, accounts[0]);
    await page.getByLabel('Open account menu', { exact: true }).click();
    await expect(
      page.getByRole('link', { name: 'Review card requests' }),
    ).toHaveCount(0);
    await page
      .getByRole('link', { name: 'Request a card', exact: true })
      .click();
    await page
      .getByLabel('Card issuer', { exact: true })
      .fill('Example Issuer');
    await page.getByLabel('Card name', { exact: true }).fill(cardName);
    await page
      .getByLabel('Card application link', { exact: true })
      .fill('https://issuer.example/apply');
    await page.getByRole('button', { name: 'Submit card' }).click();
    await expect(page.getByRole('status')).toContainText('submitted');
    await expect(
      page.getByRole('heading', { name: cardName, exact: true }),
    ).toBeVisible();
    for (const width of [320, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.goto('/admin/card-requests');
    await expect(page).toHaveURL('/account/current-cards');
    adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await login(admin, accounts[1]);
    await admin.getByLabel('Open account menu', { exact: true }).click();
    await admin.getByRole('link', { name: 'Review card requests' }).click();
    await admin.getByRole('button', { name: new RegExp(cardName) }).click();
    await admin.getByLabel('Annual fee ($)', { exact: true }).fill('0');
    await admin
      .getByLabel('Credit requirement', { exact: true })
      .selectOption('good');
    await admin.getByLabel('Reward type', { exact: true }).selectOption('none');
    await admin
      .getByLabel('Official issuer source URL')
      .fill('https://issuer.example/terms');
    await admin.getByRole('checkbox', { name: /I checked the issuer/ }).check();
    await admin.getByRole('button', { name: 'Approve and publish' }).click();
    await expect(admin.getByRole('status')).toContainText('successfully');
    const { data: published } = await service
      .from('credit_cards')
      .select('card_id')
      .eq('card_name', cardName)
      .single();
    publishedId = published?.card_id;
    expect(publishedId).toBeTruthy();
    await page.goto('/account/card-requests');
    const history = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: cardName, exact: true }),
    });
    await expect(history).toContainText('approved');
    await history.getByRole('link', { name: 'View in catalog' }).click();
    await expect(page.locator(`#card-${publishedId}`)).toBeVisible();
  } finally {
    await adminContext?.close().catch(() => {});
    for (const id of userIds) await service.auth.admin.deleteUser(id);
    if (publishedId)
      await service.from('credit_cards').delete().eq('card_id', publishedId);
    // Also clean up a publication if the assertion failed before its ID was read.
    await service.from('credit_cards').delete().eq('card_name', cardName);
  }
});
