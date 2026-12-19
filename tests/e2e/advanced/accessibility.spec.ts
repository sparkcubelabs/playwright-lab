import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { expect, test } from '../fixtures.js';
import { captureOptions, prepareView, views } from './appearance.js';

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

test('drawer covers short and tall viewports and blocks background scrolling', async ({
  page,
  taskPage,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const panel = page.getByRole('dialog', { name: 'Navigation' });
  const overlay = page.getByTestId('navigation-backdrop');
  await expect(panel).toBeVisible();
  for (const height of [480, 800]) {
    await page.setViewportSize({ width: 320, height });
    await expect
      .poll(() =>
        panel.evaluate((element) => {
          const { top, bottom } = element.getBoundingClientRect();
          return [top, bottom];
        }),
      )
      .toEqual([0, height]);
    await expect.poll(() => overlay.boundingBox()).toEqual({ x: 0, y: 0, width: 320, height });
    await testInfo.attach('drawer-320x' + height, {
      body: await page.screenshot({ fullPage: false }),
      contentType: 'image/png',
    });
  }
  await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden');
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(312, 400);
  await page.mouse.wheel(0, 400);
  // Observe after the wheel event has passed through the rendering pipeline.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden');
  await page.mouse.wheel(0, 400);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
});

test('layout switches at the sidebar and two-column boundaries without overflow', async ({
  page,
  taskPage,
}) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  const form = page.getByRole('region', { name: 'Create task' });
  const list = page.getByRole('region', { name: 'Tasks', exact: true });
  for (const width of [895, 896, 1119, 1120]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(nav).toBeVisible({ visible: width >= 896 });
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible({
      visible: width < 896,
    });
    const first = await form.boundingBox();
    const second = await list.boundingBox();
    if (!first || !second) throw new Error('Missing workspace cards at ' + width);
    if (width < 1120) expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    else expect(second.x).toBeGreaterThanOrEqual(first.x + first.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  }
});

test('forced colors retain keyboard focus and reduced motion stops spinner animation', async ({
  page,
  taskPage,
}) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.pathname === '/api/tasks',
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await taskPage.open();
    await expect(taskPage.loading).toBeVisible();
    await expect(taskPage.loading.locator('svg')).toHaveCSS('animation-name', 'none');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS('outline-style', 'solid');
    await expect(skip).toHaveCSS('outline-width', '3px');
    await expect(page.getByRole('link', { name: 'Overview' })).toHaveCSS(
      'text-decoration-line',
      'underline',
    );
  } finally {
    release();
  }
  await expect(taskPage.empty).toBeVisible();
});

test('current navigation follows fragment history and mobile selection', async ({
  taskPage,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Workspace' });
  const current = nav.locator('[aria-current="location"]');
  await expect(current).toHaveText('Overview');
  await nav.getByRole('link', { name: 'Task form' }).click();
  await expect(current).toHaveText('Task form');
  await nav.getByRole('link', { name: 'Task list' }).click();
  await expect(current).toHaveText('Task list');
  await page.goBack();
  await expect(current).toHaveText('Task form');
  await page.setViewportSize({ width: 390, height: 844 });
  const open = page.getByRole('button', { name: 'Open navigation' });
  await open.click();
  await expect(current).toHaveText('Task form');
  await nav.getByRole('link', { name: 'Task list' }).click();
  await expect(page).toHaveURL(/#tasks-heading$/);
  await open.click();
  await expect(current).toHaveText('Task list');
});

test('light and dark workspace references and filtered empty state', async ({
  page,
  taskPage,
  lab,
}, testInfo) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await expect(page.getByText('Use the task form to create your first task.')).toBeVisible();
  for (const view of views) {
    const name = await prepareView(page, view);
    await expect(page.locator('html')).toHaveCSS(
      'background-color',
      view.colorScheme === 'light' ? 'rgb(245, 245, 252)' : 'rgb(13, 13, 36)',
    );
    await testInfo.attach(name, {
      body: await page.screenshot(captureOptions),
      contentType: 'image/png',
    });
  }
  const created = await lab.api.post('/api/tasks', {
    data: { title: 'Review labels', status: 'IN_PROGRESS' },
  });
  expect(created.status()).toBe(201);
  await taskPage.statusFilter.selectOption('IN_PROGRESS');
  await expect(taskPage.task('Review labels')).toContainText('In progress');
  await taskPage.search.fill('unmatched');
  await expect(taskPage.empty).toBeVisible();
  await expect(page.getByText('Clear the search or change the status filter.')).toBeVisible();
  await scan(page, testInfo);
});
