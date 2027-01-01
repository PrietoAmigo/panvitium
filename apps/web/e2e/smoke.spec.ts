import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Smoke coverage for the current web shell (ADR-012): every launch opens on the title menu; Continue
 * fades into the lair (Altar room). From there the three rooms navigate by their doors, a diegetic
 * overlay (the desk PC) and a framed panel (the Maleficia cabinet) open and close, the live readouts
 * live in the PC's Analytics program now that the HUD is gone, and state survives a reload via
 * localStorage (ADR-006).
 */

/**
 * Dismiss the launch title menu and wait for the entry transition (fade to black → mount the lair →
 * fade back in) to finish, so the room chrome is interactive and the fade overlay no longer
 * intercepts pointer events.
 */
async function enterLair(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.title-menu')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.entry-fade')).toHaveCount(0, { timeout: 15_000 });
}

/** The room on screen: its scene carries the room's name as its accessible label. */
function room(page: Page, name: string): Locator {
  return page.getByRole('group', { name, exact: true });
}

test('loads the lair in the Altar room', async ({ page }) => {
  await page.goto('/');
  // The title menu carries the gold-leaf wordmark and the Continue entry.
  await expect(page.getByRole('dialog', { name: 'Panvitium' })).toBeVisible();
  await enterLair(page);
  // The game opens in the Altar room.
  await expect(room(page, 'The Altar Room')).toBeVisible();
});

test('navigates between the three rooms by their doors', async ({ page }) => {
  await page.goto('/');
  await enterLair(page);

  await page.getByRole('button', { name: 'To the Studio' }).click();
  await expect(room(page, 'The Studio')).toBeVisible();

  await page.getByRole('button', { name: 'To the Altar' }).click();
  await expect(room(page, 'The Altar Room')).toBeVisible();

  await page.getByRole('button', { name: 'To the Invocation Room' }).click();
  await expect(room(page, 'The Invocation Room')).toBeVisible();

  await page.getByRole('button', { name: 'To the Altar' }).click();
  await expect(room(page, 'The Altar Room')).toBeVisible();
});

test('opens and closes a diegetic overlay (the desk PC)', async ({ page }) => {
  await page.goto('/');
  await enterLair(page);
  await page.getByRole('button', { name: 'To the Studio' }).click();
  await page.getByRole('button', { name: 'PC', exact: true }).click();

  const pc = page.getByRole('dialog', { name: 'The PC' });
  await expect(pc).toBeVisible();
  await expect(pc.locator('.menu-close')).toHaveCount(0);

  await page.getByRole('button', { name: 'Close' }).click();
  await expect(pc).toBeHidden();
});

test('opens the Loculi without crashing (no render loop)', async ({ page }) => {
  await page.goto('/');
  await enterLair(page);
  await page.getByRole('button', { name: 'To the Invocation Room' }).click();
  await page.getByRole('button', { name: 'Loculi' }).click();
  // If a selector returned a fresh reference, this panel would loop and the app would collapse.
  const cabinet = page.getByRole('dialog', { name: 'Loculi' });
  await expect(cabinet).toBeVisible();
  const close = cabinet.getByRole('button', { name: 'Close' });
  const cross = close.locator('svg');
  await expect(cross).toHaveCSS('transform', 'none');
  const target = await close.boundingBox();
  await close.hover();
  await expect(cross).toHaveCSS('transform', 'matrix(-1, 0, 0, -1, 0, 0)');
  await expect(cross).toHaveCSS('color', 'rgb(255, 223, 99)');
  expect(await close.boundingBox()).toEqual(target);
  await page.mouse.move(0, 0);
  await expect(cross).toHaveCSS('transform', 'none');
  await close.click();
  await expect(cabinet).toBeHidden();
});

test('opens the Analytics program with its live readouts', async ({ page }) => {
  await page.goto('/');
  await enterLair(page);
  // The live readouts live in the PC's Analytics program.
  await page.getByRole('button', { name: 'To the Studio' }).click();
  await page.getByRole('button', { name: 'PC', exact: true }).click();
  await page.getByRole('button', { name: 'Analytics' }).click();

  // The Main tab folds in the resources and the reprobate readouts. (Souls moved to the Status Quo
  // Ledger, so it is no longer here; Influence and Gold remain.)
  const main = page.locator('.an-main');
  await expect(main).toContainText('Influence');
  await expect(main).toContainText('Reprobates');
});

test('persists state across a reload', async ({ page }) => {
  await page.goto('/');
  await enterLair(page);
  await expect(room(page, 'The Altar Room')).toBeVisible();

  const deviceIdBefore = await page.evaluate(() => localStorage.getItem('panvitium:deviceId'));
  expect(deviceIdBefore).toBeTruthy();

  await page.reload();

  // A save is written on unload (or by the 15 s autosave at the latest).
  await page.waitForFunction(() => localStorage.getItem('panvitium:save') !== null, undefined, {
    timeout: 20_000,
  });

  const blob = await page.evaluate(
    () => JSON.parse(localStorage.getItem('panvitium:save') ?? 'null') as Record<string, unknown>,
  );
  // A valid save persisted (don't pin the exact schema version — it advances with each migration).
  expect(blob.schemaVersion as number).toBeGreaterThanOrEqual(1);
  expect(blob.saveVersion as number).toBeGreaterThanOrEqual(1);

  const deviceIdAfter = await page.evaluate(() => localStorage.getItem('panvitium:deviceId'));
  expect(deviceIdAfter).toBe(deviceIdBefore);

  // The reload opens on the title menu again; Continue still boots back into the lair.
  await enterLair(page);
  await expect(room(page, 'The Altar Room')).toBeVisible();
});
