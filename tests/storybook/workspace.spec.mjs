import { writeFile } from 'node:fs/promises';
import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { serve } from './server.mjs';

const test = base.extend({
  site: [async ({}, use) => {
    const site = await serve();
    try { await use(site.origin); } finally { await site.close(); }
  }, { scope: 'worker' }],
  monitor: [async ({ context, page, site }, use) => {
    const problems = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === site || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      problems.push('External request ' + url.origin);
      return route.abort();
    });
    await context.routeWebSocket('**/*', socket => {
      problems.push('WebSocket ' + new URL(socket.url()).origin);
      socket.close();
    });
    page.on('pageerror', error => problems.push(error.message.slice(0, 200)));
    page.on('console', message => {
      if (message.type() === 'error') problems.push(message.text().slice(0, 200));
    });
    page.on('response', response => {
      if (response.status() >= 400) problems.push(response.status() + ' ' + new URL(response.url()).pathname);
    });
    await use();
    expect(problems).toEqual([]);
  }, { auto: true }],
});

const stories = [
  ['pending', 'Tasks', 'Loading tasks'],
  ['empty', 'Tasks', 'No tasks found.'],
  ['blocked', 'Read only', 'Create task'],
  ['failed', 'Create task', 'Enter a title.'],
  ['stale', 'Tasks', 'Tasks may be out of date.'],
];

for (const [state, title, content] of stories) {
  async function open(page, site) {
    await page.goto(site + '/iframe.html?id=qualification-workspace--' + state + '&viewMode=story');
    const card = page.getByRole('region', { name: title, exact: true });
    await expect(card).toBeVisible();
    await expect(card.getByText(content, { exact: true })).toBeVisible();
    return card;
  }

  test(state + ' render', async ({ page, site }) => {
    const card = await open(page, site);
    await expect(card.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
    await expect(card).toHaveAttribute('aria-labelledby', state);
  });

  test(state + ' behavior', async ({ page, site }) => {
    const card = await open(page, site);
    if (state === 'pending' || state === 'stale') {
      await expect(card.getByRole('status')).toHaveText(content);
      if (state === 'pending') await expect(card.getByRole('img')).toHaveCount(0);
    } else if (state === 'blocked') {
      const button = card.getByRole('button', { name: content });
      await expect(button).toBeDisabled();
      await button.evaluate(element => element.focus());
      await expect(button).not.toBeFocused();
    } else if (state === 'empty') {
      await expect(card.getByRole('listitem')).toHaveCount(0);
      await expect(card.getByRole('alert')).toHaveCount(0);
      await expect(card.getByText(content)).toHaveCSS('color', 'rgb(81, 84, 112)');
    } else {
      const input = card.getByRole('textbox', { name: 'Title' });
      await expect(input).toHaveAccessibleDescription(content);
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      await expect(card.getByRole('alert')).toHaveText(content);
      await card.getByText('Title', { exact: true }).click();
      await expect(input).toBeFocused();
      await input.fill('Synthetic task');
      await expect(input).toHaveValue('Synthetic task');
    }
  });

  test(state + ' accessibility', async ({ page, site }, info) => {
    await open(page, site);
    const results = await new AxeBuilder({ page }).include('#storybook-root')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    await writeFile(info.outputPath('axe-' + state + '.json'), JSON.stringify(results));
    await info.attach('axe-results', {
      contentType: 'application/json',
      body: JSON.stringify(results),
    });
    expect(results.passes.length).toBeGreaterThan(0);
    expect(results.violations).toEqual([]);
  });

  for (const width of [320, 1280]) {
    test(state + ' width ' + width, async ({ page, site }) => {
      await page.setViewportSize({ width, height: 900 });
      const card = await open(page, site);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await expect(card).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await card.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    });
  }

  for (const scheme of ['light', 'dark']) {
    test(state + ' ' + scheme, async ({ page, site }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const card = await open(page, site);
      const dark = scheme === 'dark';
      await expect(card).toHaveCSS('background-color', dark ? 'rgb(25, 25, 49)' : 'rgb(255, 255, 255)');
      await expect(card).toHaveCSS('color', dark ? 'rgb(248, 246, 255)' : 'rgb(1, 0, 68)');
    });
  }
}

test('manager docs', async ({ page, site }) => {
  await page.goto(site + '/?path=/docs/qualification-workspace--docs');
  const docs = page.frameLocator('#storybook-preview-iframe');
  await expect(docs.getByRole('heading', { name: 'Workspace', exact: true }).first()).toBeVisible();
  await expect(docs.getByText('Tasks may be out of date.', { exact: true }).first()).toBeVisible();
});
