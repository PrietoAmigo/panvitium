import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * E2E coverage for the game's one hover card (`ui/Tip`), where a real browser matters: that it is
 * placed beside its target and wholly on screen, and that a disabled control still opens it.
 */
async function enterStudio(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.title-menu')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.entry-fade')).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: 'To the Studio' }).click();
}

async function expectOnScreen(page: Page, card: Locator): Promise<void> {
  const box = await card.boundingBox();
  const view = page.viewportSize();
  if (!box || !view) throw new Error('the card is not laid out');
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
}

test('names the thing and gives its numbers, beside it and on screen', async ({ page }) => {
  await enterStudio(page);
  const card = page.locator('.tip-card');
  await expect(card).toHaveCount(0);

  const vessel = page.locator('.desidia-hud-vessel-btn');
  await vessel.hover();
  await expect(card.locator('> *')).toHaveText([
    'Desidia',
    '×1.33 time speed',
    '−1 Desidia per second',
  ]);
  await expectOnScreen(page, card);
  const v = await vessel.boundingBox();
  const c = await card.boundingBox();
  expect(c!.x).toBeGreaterThanOrEqual(v!.x + v!.width);
  await page.mouse.move(700, 100);
  await expect(card).toHaveCount(0);
});

test('a locked, disabled control still says what opens it', async ({ page }) => {
  await enterStudio(page);
  await page.getByRole('button', { name: 'The Chthonic Logos' }).click();
  const repeat = page.locator('.auto-repeat-btn').first();
  await expect(repeat).toBeDisabled();
  const box = await repeat.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  const card = page.locator('.tip-card');
  await expect(card.locator('> *')).toHaveText(['Repeat', /^Unlocks at Any Sin [IV]+$/]);
  await expectOnScreen(page, card);
  await page.mouse.move(5, 5);
  await expect(card).toHaveCount(0);
});
