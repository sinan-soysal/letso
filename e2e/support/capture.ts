import path from 'node:path';

import { type Page } from '@playwright/test';

const SCREENSHOT_DIR = path.resolve(import.meta.dirname, '../../docs/screenshots');

export async function capture(page: Page, name: string): Promise<void> {
  if (process.env.SCREENSHOTS !== '1') return;
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => Array.from(document.images).every((img) => img.complete));
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${name}.png`) });
}
