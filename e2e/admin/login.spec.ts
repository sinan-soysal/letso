import { expect, test } from '@playwright/test';
import { SAMPLE_ADMIN_EMAIL } from '@repo/db/sample';

import { loginAsSampleAdmin } from '../support/admin.ts';
import { capture } from '../support/capture.ts';

test.describe('admin login @smoke', () => {
  test('rejects a wrong password', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.getByRole('img', { name: 'letso' })).toBeVisible();
    await capture(page, 'admin-login');
    await page.getByPlaceholder('Email').fill(SAMPLE_ADMIN_EMAIL);
    await page.getByPlaceholder('Password').fill('wrong-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.locator('p.text-red-500')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('signs in with the sample credentials', async ({ page }) => {
    await loginAsSampleAdmin(page);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });
});
