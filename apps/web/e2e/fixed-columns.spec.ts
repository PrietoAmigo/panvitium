import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * The PC programs' figures sit in fixed columns: however long a number grows, no column, label or
 * panel beside it moves. Each check writes the shortest and then the longest figure the formatters
 * give into every live figure, in one synchronous step (so no tick redraws in between), and compares
 * where the neighbours stand. Layout is the CSS's doing, so only a real browser can check it.
 */
function seededSave(): string {
  const now = Date.now();
  const zero = '0';
  const sins = ['gula', 'luxuria', 'avaritia', 'tristitia', 'acedia', 'vanagloria', 'superbia'];
  return JSON.stringify({
    schemaVersion: 5,
    saveVersion: 1,
    lastTickAt: now,
    deviceId: 'e2e-fixed-columns',
    state: {
      souls: zero,
      // Ira's rank grants the acolyte the Actions tab lists.
      devotion: { ...Object.fromEntries(sins.map((s) => [s, zero])), ira: '200' },
      sigilBindings: {},
      lifetime: {
        gold: '10000',
        influence: '10',
        maxInfluence: '100',
        reprobates: 400,
        acolytes: [{ id: 1, assignedAction: null }],
        invocations: {},
        maleficia: [],
        emptioList: ['adder_stone', 'witch_ladder'],
        activeToggles: [],
        actionQueue: [],
      },
      rngState: 1,
      lastTickAt: now,
      startedAt: now,
    },
  });
}

async function openProgram(page: Page, name: string): Promise<void> {
  await page.addInitScript((save: string) => {
    localStorage.setItem('panvitium:save', save);
  }, seededSave());
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.title-menu')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('.entry-fade')).toHaveCount(0, { timeout: 15_000 });
  await page.getByRole('button', { name: 'To the Studio' }).click();
  await page.getByRole('button', { name: 'PC', exact: true }).click();
  await page.getByRole('button', { name }).click();
}

/** The boxes of every `still` element with each `figures` element holding `short`, then `long`. */
async function boxes(
  root: Locator,
  still: string,
  figures: string,
  short: string,
  long: string,
): Promise<{ short: string[]; long: string[] }> {
  await expect(root).toBeVisible();
  return root.evaluate(
    (el, a) => {
      const measure = (text: string): string[] => {
        for (const f of el.querySelectorAll(a.figures)) f.textContent = text;
        return [...el.querySelectorAll(a.still)].map((s) => {
          const r = s.getBoundingClientRect();
          return [s.className, r.left, r.top, r.width, r.height].join(' ');
        });
      };
      return { short: measure(a.short), long: measure(a.long) };
    },
    { still, figures, short, long },
  );
}

test('the Analytics tables keep their columns whatever the figures', async ({ page }) => {
  await openProgram(page, 'Analytics');
  const root = page.locator('.an-root');
  const main = await boxes(
    root,
    '.an-kpi, .an-th, .an-td, .an-ledger-row, .an-h2',
    '.an-kpi-value, .an-kpi-net, .an-num, .an-ledger-val',
    '0',
    '+888.88Qa/s',
  );
  expect(main.short.length).toBeGreaterThan(20);
  expect(main.long).toEqual(main.short);

  await root.getByRole('tab', { name: 'Actions' }).click();
  await expect(root.locator('.an-acolytes')).toBeVisible();
  const actions = await boxes(root, '.an-th, .an-td, .an-bar', '.an-num', '1s', '28h 58m 58s');
  expect(actions.short.length).toBeGreaterThan(9);
  expect(actions.long).toEqual(actions.short);
});

test('the Indagatio console and market keep their places whatever the figures', async ({
  page,
}) => {
  await openProgram(page, 'Indagatio');
  await page.locator('.orbis-row').first().click();
  const { short, long } = await boxes(
    page.locator('.orbis-surface'),
    '.orbis-globe, .orbis-panel, .orbis-invest-btn, .orbis-divest-btn, .orbis-invest-pct, ' +
      '.orbis-meter, .orbis-row-body, .orbis-acquire',
    '.orbis-invest-gold, .orbis-gold-value, .orbis-row-cost, .orbis-detail-price-value',
    '0',
    '888.88Qa g',
  );
  expect(short.length).toBeGreaterThan(9);
  expect(long).toEqual(short);
});
