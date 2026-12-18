import { type Page } from '@playwright/test';

const DAY = 86_400_000;

export function daysFromToday(days: number): Date {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return new Date(today.getTime() + days * DAY);
}

export async function pickDate(page: Page, date: Date): Promise<void> {
  const caption = date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  for (let i = 0; i < 6; i++) {
    const grid = page.getByRole('grid', { name: caption });
    if (await grid.count()) {
      await grid.getByRole('gridcell', { name: String(date.getDate()), exact: true }).click();
      return;
    }
    await page.getByRole('button', { name: 'Go to next month' }).click();
  }
  throw new Error(`Month ${caption} not reachable in date picker`);
}
