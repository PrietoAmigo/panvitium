import { test, expect, type Page } from '@playwright/test';

/**
 * The calendar in a real browser (ADR-044): an old save from before it is carried over, its inbox reads
 * by months of the game's own years, the PC tells the game's date, and nothing shows the host's.
 */
function oldSave(): string {
  const now = Date.now();
  const start = now - 10 * 3_600_000;
  const zero = '0';
  const min = 60_000;
  return JSON.stringify({
    schemaVersion: 15,
    saveVersion: 7,
    lastTickAt: now,
    deviceId: 'e2e-calendar',
    state: {
      souls: '10',
      totalSoulsObtained: '2000000',
      devotion: {
        gula: zero,
        luxuria: zero,
        avaritia: zero,
        tristitia: zero,
        ira: '200',
        acedia: zero,
        vanagloria: zero,
        superbia: zero,
      },
      eternalDevotion: zero,
      sigilBindings: {},
      firstDescentSeen: true,
      lifetime: {
        gold: '1000',
        influence: zero,
        maxInfluence: '100',
        reprobates: 5,
        acolytes: [],
        invocations: {},
        maleficia: [],
        emptioList: [],
        actionQueue: [],
        inbox: [
          { id: 'newsletter-local', receivedAt: start + 4 * min, readAt: start + 5 * min },
          { id: 'gideon-1', receivedAt: start + 62 * min, readAt: null },
          { id: 'parish-1', receivedAt: start + 500 * min, readAt: null },
        ],
      },
      rngState: 1,
      lastTickAt: now,
      startedAt: start,
      katabasisCount: 4,
    },
  });
}

async function openInbox(page: Page): Promise<void> {
  await page.addInitScript((save: string) => {
    if (localStorage.getItem('panvitium:save') === null)
      localStorage.setItem('panvitium:save', save);
  }, oldSave());
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.title-menu')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.entry-fade')).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: 'To the Studio' }).click();
  await page.getByRole('button', { name: 'PC', exact: true }).click();
  await expect(page.locator('.pc-clock')).toHaveText(/^Sun 1 May 2016, \d\d:\d\d$/);
  await page.getByRole('button', { name: /Emails/ }).click();
}

test('an old save reads by the months of its own years', async ({ page }) => {
  await openInbox(page);
  const pc = page.locator('.pc-window');
  await expect(pc.locator('.pc-clock')).toBeVisible();
  await expect(pc).toContainText('January 2015');
  await expect(pc).toContainText('May 2015');
  await pc.getByRole('button', { name: /Fair results, a record squash/ }).click();
  await expect(pc.getByRole('heading', { level: 2 })).toHaveText(
    'Fair results, a record squash, and a note on the footbridge',
  );
  await expect(pc).not.toContainText(String(new Date().getFullYear()));
  const clock = await pc.locator('.pc-clock').boundingBox();
  const close = await pc.getByRole('button', { name: 'Close' }).boundingBox();
  expect(clock!.x + clock!.width).toBeLessThanOrEqual(close!.x);
});
