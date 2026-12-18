import { expect, type Page } from '@playwright/test';
import { SAMPLE_ADMIN_EMAIL, SAMPLE_ADMIN_PASSWORD } from '@repo/db/sample';

export async function loginAsSampleAdmin(page: Page): Promise<void> {
  await page.goto('/admin/login');
  await page.getByPlaceholder('Email').fill(SAMPLE_ADMIN_EMAIL);
  await page.getByPlaceholder('Password').fill(SAMPLE_ADMIN_PASSWORD);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}
