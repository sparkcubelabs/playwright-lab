import { expect, test } from './fixtures.js';

test('BROWSER-SMOKE launches Chromium and persists a task across page reload', async ({
  page,
  lab,
}) => {
  const response = await page.goto(lab.webURL);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Sparkcube Task Manager' })).toBeVisible();
  await expect(page.getByText('No tasks found.', { exact: true })).toBeVisible();

  await page.getByLabel('Title', { exact: true }).fill('Browser smoke task');
  await page.getByRole('button', { name: 'Create task' }).click();
  await expect(
    page.getByRole('heading', { name: 'Browser smoke task', exact: true }),
  ).toBeVisible();

  const tasks = await lab.api.get('/api/tasks');
  expect(tasks.status()).toBe(200);
  expect(await tasks.json()).toEqual({
    tasks: [expect.objectContaining({ title: 'Browser smoke task', status: 'TODO' })],
  });

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Browser smoke task', exact: true }),
  ).toBeVisible();
});
