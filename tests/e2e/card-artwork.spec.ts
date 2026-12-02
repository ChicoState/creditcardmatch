import { expect, test, type Locator } from '@playwright/test';
import sharp from 'sharp';

async function expectNameAboveArtwork(name: Locator, artwork: Locator) {
  const nameBox = await name.boundingBox();
  const artworkBox = await artwork.boundingBox();
  expect(nameBox).not.toBeNull();
  expect(artworkBox).not.toBeNull();
  expect(artworkBox!.y).toBeGreaterThanOrEqual(nameBox!.y + nameBox!.height);
  expect(artworkBox!.width).toBeLessThanOrEqual(280);
}

for (const viewport of [
  { width: 1280, height: 900 },
  { width: 375, height: 812 },
]) {
  test.describe(`card artwork at ${viewport.width}px`, () => {
    test.use({ viewport });

    test('shows artwork in results, cart, and comparison without cropping', async ({
      page,
    }) => {
      const png = await sharp({
        create: { width: 320, height: 202, channels: 4, background: '#256355' },
      })
        .png()
        .toBuffer();
      await page.route('**/_next/image?**', (route) =>
        route.fulfill({ contentType: 'image/png', body: png }),
      );
      await page.goto('/results');
      const card = page.locator('article.result-card').first();
      const image = card.getByRole('img');
      await expect(image).toBeVisible();
      // Responsive srcset density changes naturalWidth, even for the same PNG.
      await expect
        .poll(() =>
          image.evaluate(
            (element: HTMLImageElement) =>
              element.complete && element.naturalWidth > 0,
          ),
        )
        .toBe(true);
      await expect(image).toHaveCSS('object-fit', 'contain');
      await expect(image).toHaveAttribute('src', /images%2Fcards%2F.+\.png/);
      const name = card.getByRole('heading', { level: 2 });
      const cardName = await name.innerText();
      await expectNameAboveArtwork(name, image);
      await card.getByRole('button', { name: /^Add to compare:/ }).click();
      const cart = page.getByRole('region', { name: 'Comparison cart' });
      await expect(cart.getByRole('img')).toBeVisible();
      await expectNameAboveArtwork(
        cart.getByText(cardName, { exact: true }),
        cart.getByRole('img'),
      );
      await page.goto('/compare');
      await expect(page.getByRole('table').getByRole('img')).toBeVisible();
      await expectNameAboveArtwork(
        page.getByRole('table').getByRole('heading', { name: cardName }),
        page.getByRole('table').getByRole('img'),
      );
      const fitsViewport = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(fitsViewport).toBe(true);
    });

    test('shows N/A for missing images while comparison controls still work', async ({
      page,
    }) => {
      await page.route('**/_next/image?**', (route) =>
        route.fulfill({ status: 404, body: 'Missing' }),
      );
      await page.goto('/results');
      const card = page.locator('article.result-card').first();
      await expect(
        card.getByRole('img', { name: /^Artwork unavailable for/ }),
      ).toHaveText('N/A');
      await expect(card.locator('img')).toHaveCount(0);
      await card.getByRole('button', { name: /^Add to compare:/ }).click();
      await expect(
        page.getByRole('region', { name: 'Comparison cart' }).getByText('N/A'),
      ).toBeVisible();
      await page.goto('/compare');
      await expect(page.getByRole('table').getByText('N/A')).toBeVisible();
      await page.getByRole('button', { name: /^Remove / }).click();
      await expect(
        page.getByRole('heading', {
          name: 'Start with a card that interests you.',
        }),
      ).toBeVisible();
    });
  });
}
