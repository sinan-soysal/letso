import { expect, test } from '@playwright/test';

import { loginAsSampleAdmin } from '../support/admin.ts';
import { capture } from '../support/capture.ts';

test.describe('admin properties', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsSampleAdmin(page);
    await page.goto('/admin/properties');
    await expect(page.getByRole('heading', { name: 'Properties', level: 1 })).toBeVisible();
  });

  test('lists the sample properties', async ({ page }) => {
    for (const name of ['Casa Marea', 'The Linden Lofts', 'Pine Hollow']) {
      await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();
    }
    await capture(page, 'admin-properties');
  });

  test('creates and renames a property', async ({ page }) => {
    const name = `Harbour House ${Date.now()}`;
    await page.getByRole('button', { name: 'Add Property' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name', { exact: true }).fill(name);
    await dialog.getByLabel('Line 1').fill('1 Harbour Road');
    await dialog.getByLabel('City').fill('Porto');
    await dialog.getByLabel('Postal Code').fill('4000-001');
    await dialog.getByLabel('Country').fill('Portugal');
    await dialog.getByRole('radio', { name: 'Yes' }).check();
    await dialog.getByLabel('Base Price / Night').fill('180');
    await capture(page, 'admin-property-edit');
    await dialog.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('row').filter({ hasText: name })).toBeVisible();

    await page
      .getByRole('row')
      .filter({ hasText: name })
      .getByRole('button', { name: 'Edit' })
      .click();
    await page.getByRole('dialog').getByLabel('Name', { exact: true }).fill(`${name} (renamed)`);
    await page.getByRole('dialog').getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByRole('row').filter({ hasText: `${name} (renamed)` })).toBeVisible();
  });
});
