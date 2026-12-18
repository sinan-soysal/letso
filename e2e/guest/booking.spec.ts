import { expect, test, type Locator, type Page } from '@playwright/test';

import { capture } from '../support/capture.ts';
import { daysFromToday, pickDate } from '../support/dates.ts';

async function openBookingForm(page: Page): Promise<void> {
  await page.goto('/sample');
  await page.getByText('Casa Marea', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Select Dates' })).toBeVisible();
  await pickDate(page, daysFromToday(50));
  await pickDate(page, daysFromToday(53));
  const row = page.getByRole('row').filter({ hasText: 'Garden Studio' });
  await expect(row.getByRole('button', { name: 'Book' })).toBeEnabled();
  await capture(page, 'guest-booking-dates');
  await row.getByRole('button', { name: 'Book' }).click();
  await expect(page.getByRole('heading', { name: 'Complete your booking' })).toBeVisible();
}

async function fillGuestDetails(page: Page): Promise<void> {
  await page.getByLabel('First name').fill('Alex');
  await page.getByLabel('Last name').fill('Morgan');
  await page.getByLabel('Email').fill('alex.morgan@example.com');
  await page.getByRole('checkbox').check();
}

async function waitUntilSettled(locator: Locator): Promise<void> {
  let last = '';
  await expect
    .poll(
      async () => {
        await locator.scrollIntoViewIfNeeded();
        const box = JSON.stringify(await locator.boundingBox());
        const settled = box === last;
        last = box;
        return settled;
      },
      { intervals: [500], timeout: 10_000 },
    )
    .toBe(true);
}

test.describe('guest booking', () => {
  test('picks dates and reaches the guest details form', async ({ page }) => {
    await openBookingForm(page);
    await fillGuestDetails(page);
    await expect(page.getByText('Booking Summary')).toBeVisible();
    await capture(page, 'guest-booking-details');
  });

  test('pays with a test card and sees the confirmation', async ({ page }) => {
    test.skip(
      !process.env.STRIPE_SECRET_KEY || !process.env.SAMPLE_STRIPE_ACCOUNT_ID,
      'Needs Stripe test keys and a test Connect account',
    );
    await openBookingForm(page);
    await fillGuestDetails(page);
    await page.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(page.getByRole('heading', { name: 'Payment' })).toBeVisible();
    const card = page.frameLocator('iframe[title*="payment"]').first();
    await card.getByRole('textbox', { name: /card number/i }).fill('4242 4242 4242 4242');
    await card.getByRole('textbox', { name: /expiration|expiry/i }).fill('12 / 34');
    await card.getByRole('textbox', { name: /security code|cvc/i }).fill('123');
    const postalCode = card.getByRole('textbox', { name: /postal code|postcode|zip/i });
    if (await postalCode.isVisible()) await postalCode.fill('EC1A 1BB');
    await page.getByRole('heading', { name: 'Payment' }).click();
    const pay = page.getByRole('button', { name: 'Pay now' });
    await waitUntilSettled(pay);
    await capture(page, 'guest-booking-payment');
    await pay.click();
    await expect(page.getByRole('heading', { name: 'Booking Confirmed!' })).toBeVisible({
      timeout: 60_000,
    });
    await capture(page, 'guest-booking-confirmed');
  });
});
