import { expect, test } from '@playwright/test';

import { loginAsSampleAdmin } from '../support/admin.ts';
import { capture } from '../support/capture.ts';

test.describe('admin pages', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsSampleAdmin(page);
  });

  test('dashboard shows revenue and occupancy', async ({ page }) => {
    await expect(page.getByText('MTD Revenue')).toBeVisible();
    await expect(page.getByText('Occupancy Rate')).toBeVisible();
    await expect(page.getByText('Revenue by Unit')).toBeVisible();
    await capture(page, 'admin-dashboard');
  });

  test('units lists all eight sample units', async ({ page }) => {
    await page.goto('/admin/units');
    await expect(page.getByRole('heading', { name: 'Units', level: 1 })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'Ocean View Suite' })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: 'Loft Room' })).toBeVisible();
    await expect(page.locator('tbody tr')).toHaveCount(8);
    await capture(page, 'admin-units');
  });

  test('bookings lists the seeded bookings', async ({ page }) => {
    await page.goto('/admin/bookings');
    await expect(page.getByRole('heading', { name: 'Bookings', level: 1 })).toBeVisible();
    await expect(page.getByText('SMPL0001')).toBeVisible();
    expect(await page.locator('tbody tr').count()).toBeGreaterThanOrEqual(10);
    await capture(page, 'admin-bookings');
  });

  test('calendar shows booked stays', async ({ page }) => {
    await page.goto('/admin/calendar');
    await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible();
    await expect(page.getByText(/SMPL\d{4}/).first()).toBeVisible();
    await capture(page, 'admin-calendar');
  });

  test('pricing shows the seasonal rules', async ({ page }) => {
    await page.goto('/admin/pricing');
    await expect(page.getByRole('heading', { name: 'Pricing Rules', level: 1 })).toBeVisible();
    await expect(page.getByText('High season').first()).toBeVisible();
    await capture(page, 'admin-pricing');
  });

  test('reviews lists guest reviews with replies', async ({ page }) => {
    await page.goto('/admin/reviews');
    await expect(page.getByRole('heading', { name: 'Guest Reviews', level: 1 })).toBeVisible();
    expect(await page.locator('tbody tr').count()).toBeGreaterThanOrEqual(3);
    await expect(page.getByRole('button', { name: 'Edit Reply' }).first()).toBeVisible();
    await capture(page, 'admin-reviews');
  });

  test('branding page loads the tenant branding', async ({ page }) => {
    await page.goto('/admin/branding');
    await expect(page.getByRole('heading', { name: 'Branding', level: 1 })).toBeVisible();
    await capture(page, 'admin-branding');
  });
});
