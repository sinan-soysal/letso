import { expect, test } from '@playwright/test';

import { capture } from '../support/capture.ts';

test.describe('guest browsing @smoke', () => {
  test('lists the sample properties', async ({ page }, testInfo) => {
    await page.goto('/sample');
    await expect(page.getByRole('heading', { name: 'Properties' })).toBeVisible();
    for (const name of ['Casa Marea', 'The Linden Lofts', 'Pine Hollow']) {
      await expect(page.getByText(name, { exact: true })).toBeVisible();
    }
    if (testInfo.project.name === 'mobile') {
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await capture(page, 'guest-mobile-home');
    } else {
      await capture(page, 'guest-home');
    }
  });

  test('shows a property with its units', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'mobile');
    await page.goto('/sample');
    await page.getByText('Casa Marea', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Casa Marea', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Select Dates' })).toBeVisible();
    for (const unit of ['Ocean View Suite', 'Garden Studio', 'Family Wing']) {
      await expect(page.getByText(unit, { exact: true }).first()).toBeVisible();
    }
    await capture(page, 'guest-property');
  });
});
