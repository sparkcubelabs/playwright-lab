import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { expect, test } from '../fixtures.js';

async function scan(page: Page, testInfo: TestInfo) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  // Retain results (including incomplete checks needing manual review), even on failure.
  await testInfo.attach('axe-results', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json',
  });
  expect(results.violations).toEqual([]);
}

test('TC-E2E-NFR006-02 scans the settled empty state', async ({ taskPage, page }, testInfo) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.loading).toBeHidden();
  await scan(page, testInfo);
});

test('TC-E2E-NFR006-03 scans a populated list and task form', async ({
  taskPage,
  page,
  lab,
}, testInfo) => {
  const response = await lab.api.post('/api/tasks', {
    data: { title: 'Review accessibility', description: 'Synthetic task', priority: 'HIGH' },
  });
  expect(response.status()).toBe(201);
  await taskPage.open();
  await expect(taskPage.task('Review accessibility')).toBeVisible();
  await expect(taskPage.empty).toBeHidden();
  await scan(page, testInfo);
});

test('TC-E2E-NFR006-04 scans the open deletion confirmation dialog', async ({
  taskPage,
  page,
  lab,
}, testInfo) => {
  const response = await lab.api.post('/api/tasks', { data: { title: 'Confirm accessibility' } });
  expect(response.status()).toBe(201);
  await taskPage.open();
  await expect(taskPage.task('Confirm accessibility')).toBeVisible();
  await taskPage.requestDelete('Confirm accessibility');
  await expect(taskPage.deleteDialog).toBeVisible();
  await expect(taskPage.deleteDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await scan(page, testInfo);
  await taskPage.deleteDialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(taskPage.deleteDialog).toBeHidden();
  await expect(taskPage.task('Confirm accessibility')).toBeVisible();
});

test('Theme responds to system changes, keyboard selection and reload at 320px', async ({
  taskPage,
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  const group = page.getByRole('group', { name: 'Color theme' });
  const system = group.getByRole('radio', { name: 'System' });
  const dark = group.getByRole('radio', { name: 'Dark' });
  const light = group.getByRole('radio', { name: 'Light' });
  const canvas = page.locator('html');
  await expect(system).toBeChecked();
  await expect(canvas).toHaveCSS('background-color', 'rgb(245, 245, 252)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(canvas).toHaveCSS('background-color', 'rgb(13, 13, 36)');
  await system.press('ArrowRight');
  await expect(light).toBeChecked();
  await expect(light).toBeFocused();
  await expect(canvas).toHaveCSS('background-color', 'rgb(245, 245, 252)');
  await light.press('ArrowRight');
  await expect(dark).toBeChecked();
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  await expect(taskPage.empty).toBeVisible();
  await expect(dark).toBeChecked();
  await expect(canvas).toHaveCSS('background-color', 'rgb(13, 13, 36)');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await scan(page, testInfo);
  await dark.press('ArrowRight');
  await expect(system).toBeChecked();
  await expect(canvas).toHaveCSS('background-color', 'rgb(245, 245, 252)');
});

test('desktop skip link and sidebar navigate without losing a draft', async ({
  taskPage,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeHidden();
  await nav.getByRole('link', { name: 'Task form' }).click();
  await expect(page.getByRole('heading', { name: 'Create task' })).toBeFocused();
  await taskPage.title.fill('Draft survives navigation');
  await nav.getByRole('link', { name: 'Task list' }).click();
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeFocused();
  await expect(taskPage.title).toHaveValue('Draft survives navigation');
});

test('320px navigation traps focus, supports Escape and moves focus on selection', async ({
  taskPage,
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await trigger.press('Enter');
  const close = drawer.getByRole('button', { name: 'Close navigation' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const last = drawer.getByRole('link', { name: 'Task list' });
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await expect.poll(() => drawer.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await scan(page, testInfo);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await last.click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeFocused();
});

test('resizing an open tablet drawer restores the desktop workspace', async ({
  page,
  taskPage,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await taskPage.search.fill('preserved');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(drawer).toBeHidden();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByRole('navigation', { name: 'Workspace' })).toBeVisible();
  await expect(taskPage.search).toHaveValue('preserved');
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  await expect(drawer).toBeHidden();
});
