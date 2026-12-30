import { test, expect } from '@playwright/test';

test('production shell reopens and saves locally offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Complete Read 20 pages' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Undo Read 20 pages' })).toBeVisible();
});
