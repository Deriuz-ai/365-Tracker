import { test, expect } from '@playwright/test';

test('navigation, completion, persistence and reward redemption', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Complete Read 20 pages' }).click();
  await expect(page.getByRole('button', { name: 'Undo Read 20 pages' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Undo Read 20 pages' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Rewards' }).click();
  await page.getByRole('button', { name: 'Redeem', exact: true }).first().click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Redemption history')).toBeVisible();
  await expect(page.locator('.history-row')).toHaveCount(1);
  for (const name of ['Tasks','Gym','Progress','Settings','Today']) {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true }).first()).toBeVisible();
  }
});

test('create recurring activity and record a timed session', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: 'New activity' }).click();
  await page.getByLabel('Activity name').fill('Practice session');
  await page.getByLabel('Execution').selectOption('timed');
  await page.getByLabel('Duration (minutes)').fill('1');
  await page.getByLabel('XP reward').fill('20');
  await page.getByRole('button', { name: 'Create activity' }).click();
  await page.getByRole('button', { name: 'Execute Practice session' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(30000);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Stop & record' }).click();
  await expect(page.getByText('Session recorded · 10 XP earned')).toBeVisible();
});

test('mobile navigation and workout sets', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(nav).toBeVisible();
  await page.getByRole('button', { name: 'Execute Strength training' }).click();
  const set = page.getByRole('button', { name: 'Chest press, set 1' });
  await set.click();
  await expect(set).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await nav.getByRole('button', { name: 'Progress' }).click();
  await expect(page.getByRole('heading', { name: 'Activity heatmap' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('weekly and monthly tasks can be created, edited and removed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Tasks', exact: true }).click();
  await page.getByRole('button', { name: 'Weekly', exact: true }).click();
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Activity name').fill('Weekly review');
  await page.getByLabel('Completions per week').fill('2');
  await page.getByRole('button', { name: 'Create activity' }).click();
  await expect(page.getByText('Weekly review', { exact: true })).toBeVisible();
  await page.locator('.task-row').filter({ hasText: 'Weekly review' }).getByLabel('More actions').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Activity name').fill('Weekly planning');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.locator('.task-row').filter({ hasText: 'Weekly planning' }).getByLabel('More actions').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByText('Weekly planning', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Monthly', exact: true }).click();
  await page.getByRole('button', { name: 'New task' }).click();
  await page.getByLabel('Activity name').fill('Monthly review');
  await page.getByLabel('Day of month').fill('15');
  await page.getByRole('button', { name: 'Create activity' }).click();
  await expect(page.getByText('Monthly review', { exact: true })).toBeVisible();
});

test('routine, reward, preferences and heatmap controls', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Gym', exact: true }).click();
  await page.getByRole('button', { name: 'New routine' }).click();
  await page.getByLabel('Routine name').fill('Mobility');
  await page.getByLabel('Exercise name').fill('Stretch');
  await page.getByRole('button', { name: 'Save routine' }).click();
  await expect(page.getByRole('heading', { name: 'Mobility' })).toBeVisible();
  await nav.getByRole('button', { name: 'Rewards', exact: true }).click();
  await page.getByRole('button', { name: 'New reward' }).click();
  await page.getByLabel('Reward name').fill('Reading break');
  await page.getByLabel('XP cost').fill('5');
  await page.getByRole('button', { name: 'Save reward' }).click();
  await expect(page.getByRole('heading', { name: 'Reading break' })).toBeVisible();
  await nav.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByPlaceholder('New category').fill('Study');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove Study' })).toBeVisible();
  await nav.getByRole('button', { name: 'Progress', exact: true }).click();
  const year = Number(await page.getByLabel('Heatmap year').inputValue());
  await page.getByRole('button', { name: 'Previous year' }).click();
  await expect(page.getByLabel('Heatmap year')).toHaveValue(String(year-1));
  await page.getByRole('button', { name: 'Next year' }).click();
  await expect(page.getByLabel('Heatmap year')).toHaveValue(String(year));
  await page.locator('.heatmap button').first().click();
  await expect(page.locator('.date-detail')).toBeVisible();
});

test('reordering, filtering and automatic timer completion', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const strength = page.locator('.task-row').filter({ hasText: 'Strength training' });
  await strength.getByLabel('More actions').click();
  await page.getByRole('button', { name: 'Move up' }).click();
  const names = await page.locator('.task-name').allTextContents();
  expect(names.indexOf('Strength training')).toBeLessThan(names.indexOf('Plan the day'));
  await page.getByRole('button', { name: 'Completed', exact: true }).click();
  await expect(page.locator('.task-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remaining', exact: true }).click();
  await expect(page.locator('.task-row')).toHaveCount(4);
  await page.getByRole('button', { name: 'New activity' }).click();
  await page.getByLabel('Activity name').fill('One minute');
  await page.getByLabel('Execution').selectOption('timed');
  await page.getByLabel('Duration (minutes)').fill('1');
  await page.getByRole('button', { name: 'Create activity' }).click();
  await page.getByRole('button', { name: 'Execute One minute' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.fastForward(60000);
  await expect(page.getByText('Session recorded · 10 XP earned')).toBeVisible();
});

test('clearing local preview starts an empty workspace', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Clear local preview data' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await expect(page.getByRole('heading', { name: 'Your day starts here' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your day starts here' })).toBeVisible();
});
