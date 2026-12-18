import { expect, test, type Page } from '@playwright/test';

import { loginAsSampleAdmin } from '../support/admin.ts';

const ADMIN_PAGES = [
  'dashboard',
  'properties',
  'units',
  'bookings',
  'calendar',
  'pricing',
  'ical-feeds',
  'branding',
  'stripe',
  'reviews',
  'monitoring',
  'domain',
];

interface Fit {
  pageOverflow: number;
  mainOverflow: number;
  mainWidth: number;
  viewport: number;
}

async function measureFit(page: Page): Promise<Fit> {
  return page.evaluate(() => {
    const main = document.querySelector('main')!;
    return {
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
      mainOverflow: main.scrollWidth - main.clientWidth,
      mainWidth: main.clientWidth,
      viewport: window.innerWidth,
    };
  });
}

test.describe('admin on a phone', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsSampleAdmin(page);
  });

  for (const name of ADMIN_PAGES) {
    test(`${name} fits the screen`, async ({ page }) => {
      await page.goto(`/admin/${name}`);
      await expect(page.locator('main h1').first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      const fit = await measureFit(page);
      await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
      expect(fit.pageOverflow, 'page scrolls sideways').toBeLessThanOrEqual(0);
      expect(fit.mainOverflow, 'content wider than the screen').toBeLessThanOrEqual(0);
      expect(fit.mainWidth, 'content squeezed by the sidebar').toBe(fit.viewport);
    });
  }

  const FORMS = [
    { page: 'properties', button: 'Add Property' },
    { page: 'units', button: 'Add Unit' },
    { page: 'pricing', button: 'Add Rule' },
  ];

  for (const form of FORMS) {
    test(`${form.button} form fits the screen`, async ({ page }) => {
      await page.goto(`/admin/${form.page}`);
      await page.getByRole('button', { name: form.button }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      const box = (await dialog.boundingBox())!;
      const viewport = page.viewportSize()!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('navigation opens from the menu button', async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Admin' });
    await expect(nav).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(nav).toBeVisible();
    await nav.getByRole('link', { name: 'Bookings' }).click();
    await expect(page).toHaveURL(/\/admin\/bookings/);
    await expect(nav).toBeHidden();
  });
});
