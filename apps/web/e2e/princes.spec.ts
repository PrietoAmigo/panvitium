import { test, expect, type Page } from '@playwright/test';

/**
 * The Princes' scene: while a Prince speaks, a click anywhere off his statue only turns away from
 * him. It chooses no other Prince, takes neither way out on the hell floor, and pours no souls, even
 * where his own hotspot reaches down into the floor. What covers what is the CSS's doing, so only a
 * real browser can check it.
 */

/** Resume a save left down among the Princes, with souls in hand. */
async function enterCourt(page: Page): Promise<void> {
  const zero = '0';
  const now = Date.now();
  const sins = ['gula', 'luxuria', 'avaritia', 'tristitia', 'ira', 'acedia', 'vanagloria'];
  const save = JSON.stringify({
    schemaVersion: 5,
    saveVersion: 1,
    lastTickAt: now,
    deviceId: 'e2e-princes',
    state: {
      souls: '1000',
      devotion: Object.fromEntries([...sins, 'superbia'].map((s) => [s, zero])),
      eternalDevotion: zero,
      sigilBindings: {},
      lifetime: {
        gold: zero,
        influence: zero,
        maxInfluence: '100',
        reprobates: 0,
        acolytes: [],
        invocations: {},
        maleficia: [],
        emptioList: [],
        activeToggles: [],
        toggleDurations: {},
        actionQueue: [],
      },
      rngState: 1,
      lastTickAt: now,
      startedAt: now,
      katabasisCount: 1,
      inKatabasis: true,
    },
  });
  await page.addInitScript((s: string) => localStorage.setItem('panvitium:save', s), save);
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.title-menu')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.entry-fade')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.statue')).toHaveCount(8);
}

test('a click anywhere off the chosen Prince only turns away from him', async ({ page }) => {
  await enterCourt(page);
  const { width, height } = page.viewportSize()!;
  const at = (x: number, y: number): Promise<void> => page.mouse.click(x * width, y * height);
  const words = page.locator('.inscription');
  const souls = page.locator('.soul-meter .val');
  const before = await souls.textContent();
  const choose = async (): Promise<void> => {
    await at(0.083, 0.5);
    await expect(words).toHaveAttribute('data-sin', 'gula');
  };
  const turnedAway = async (): Promise<void> => {
    await expect(words).toHaveCount(0);
    await expect(page.locator('.statue')).toHaveCount(8); // still among the Princes
    await expect(page.locator('.floor-rise.is-armed')).toHaveCount(0);
    await expect(souls).toHaveText(before!);
  };

  // Another Prince: turned away from Gula, not on to him; the next click chooses him.
  await choose();
  await at(0.69, 0.5);
  await turnedAway();
  await at(0.69, 0.5);
  await expect(words).toHaveAttribute('data-sin', 'acedia');
  await at(0.5, 0.05); // the open dark
  await turnedAway();

  // The hell floor: the rise, and the crawl right beneath Gula, inside his own hotspot.
  await choose();
  await at(0.75, 0.95);
  await turnedAway();
  await choose();
  await at(0.083, 0.95);
  await turnedAway();

  // A press on Gula himself keeps him, and pours.
  await choose();
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(words).toHaveAttribute('data-sin', 'gula');
  await expect(souls).not.toHaveText(before!);

  // With no Prince chosen the floor answers again.
  await at(0.5, 0.05);
  await expect(words).toHaveCount(0);
  await at(0.75, 0.95);
  await expect(page.locator('.floor-rise.is-armed')).toHaveCount(1);
});
