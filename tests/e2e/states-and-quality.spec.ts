import type { Page } from '@playwright/test';
import type { TaskPage } from './task-page.js';
import { expect, test } from './fixtures.js';

// Match only the task-list endpoint; leave real application assets and writes alone.
const listURL = (url: URL) => url.pathname === '/api/tasks';

async function withHeldList(page: Page, action: () => Promise<void>, verify: () => Promise<void>) {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    listURL,
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    const requested = page.waitForRequest((request) => listURL(new URL(request.url())));
    await Promise.all([action(), requested]);
    await verify();
  } finally {
    release();
  }
}

async function expectCounts(taskPage: TaskPage, counts: Record<string, number>) {
  for (const [label, count] of Object.entries(counts)) {
    await expect(taskPage.count(label)).toHaveText(String(count));
  }
}

test('TC-E2E-FR001-03 shows loading while the initial list request is held', async ({
  page,
  taskPage,
}) => {
  await withHeldList(
    page,
    () => taskPage.open(),
    async () => {
      await expect(taskPage.loading).toBeVisible();
      await expect(taskPage.empty).toBeHidden();
    },
  );
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.loading).toBeHidden();
});

test('TC-E2E-FR009-01 shows empty state after deleting the final task', async ({
  taskPage,
  lab,
}) => {
  const response = await lab.api.post('/api/tasks', { data: { title: 'Last task' } });
  expect(response.status()).toBe(201);
  await taskPage.open();
  await taskPage.requestDelete('Last task');
  await taskPage.deleteDialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.list).toHaveCount(0);
  const tasks = await lab.api.get('/api/tasks');
  expect(tasks.status()).toBe(200);
  expect(await tasks.json()).toEqual({ tasks: [] });
});

test('TC-E2E-FR009-02 shows loading again during a filter request', async ({
  page,
  taskPage,
  lab,
}) => {
  const response = await lab.api.post('/api/tasks', {
    data: { title: 'Pending task', status: 'TODO' },
  });
  expect(response.status()).toBe(201);
  await taskPage.open();
  await expect(taskPage.task('Pending task')).toBeVisible();
  await withHeldList(
    page,
    async () => {
      await taskPage.statusFilter.selectOption('DONE');
    },
    async () => {
      await expect(taskPage.loading).toBeVisible();
      await expect(taskPage.task('Pending task')).toBeHidden();
    },
  );
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.loading).toBeHidden();
});

test('TC-E2E-FR009-03 displays HTTP and network errors and recovers on retry', async ({
  page,
  taskPage,
}) => {
  await page.route(
    listURL,
    (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: 'Internal Server Error',
          status: 500,
          detail: 'Synthetic server failure.',
        },
      }),
    { times: 1 },
  );
  await taskPage.open();
  await expect(page.getByRole('alert')).toHaveText('Synthetic server failure.');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(taskPage.empty).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.route(listURL, (route) => route.abort('failed'), { times: 1 });
  await page.reload();
  // Network failure wording is browser-dependent; assert the visible error and recovery.
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('alert')).not.toHaveText('');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(taskPage.empty).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('TC-E2E-FR010-01 calculates total, status and priority for the filtered list', async ({
  taskPage,
  lab,
}) => {
  for (const data of [
    { title: 'First', status: 'TODO', priority: 'LOW' },
    { title: 'Second', status: 'IN_PROGRESS', priority: 'HIGH' },
    { title: 'Third', status: 'DONE', priority: 'HIGH' },
  ]) {
    expect((await lab.api.post('/api/tasks', { data })).status()).toBe(201);
  }
  await taskPage.open();
  await expectCounts(taskPage, {
    Total: 3,
    'To do': 1,
    'In progress': 1,
    Done: 1,
    LOW: 1,
    MEDIUM: 0,
    HIGH: 2,
  });
  await taskPage.statusFilter.selectOption('DONE');
  await expectCounts(taskPage, {
    Total: 1,
    'To do': 0,
    'In progress': 0,
    Done: 1,
    LOW: 0,
    MEDIUM: 0,
    HIGH: 1,
  });
  await expect(taskPage.task('Third')).toBeVisible();
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(1);
});

test('TC-E2E-FR010-02 updates statistics after create, edit and delete', async ({ taskPage }) => {
  await taskPage.open();
  await expectCounts(taskPage, { Total: 0, 'To do': 0, Done: 0, MEDIUM: 0 });
  await taskPage.create({ title: 'Count me' });
  await expectCounts(taskPage, { Total: 1, 'To do': 1, Done: 0, MEDIUM: 1 });
  await taskPage.edit('Count me');
  await taskPage.status.selectOption('DONE');
  await taskPage.save();
  await expectCounts(taskPage, { Total: 1, 'To do': 0, Done: 1, MEDIUM: 1 });
  await taskPage.requestDelete('Count me');
  await taskPage.deleteDialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expectCounts(taskPage, { Total: 0, 'To do': 0, Done: 0, MEDIUM: 0 });
});

test('TC-E2E-NFR004-02 renders markup-like user input as literal text', async ({
  taskPage,
  page,
}) => {
  const title = '<img src=x onerror=alert(1)>';
  const description = '<script>alert(1)</script>';
  // Unexpected script-triggered dialogs should fail the test, not block it.
  let unexpectedDialog = false;
  page.on('dialog', async (dialog) => {
    unexpectedDialog = true;
    await dialog.dismiss();
  });
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await taskPage.create({ title, description });
  const item = taskPage.task(title);
  await expect(item).toBeVisible();
  await expect(item.getByText(description, { exact: true })).toBeVisible();
  await expect(item.locator('img, script')).toHaveCount(0);
  expect(unexpectedDialog).toBe(false);
});

test('TC-E2E-NFR006-01 supports accessible names and keyboard form and dialog interactions', async ({
  taskPage,
  page,
}) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.title).toHaveAccessibleName('Title');
  await expect(taskPage.description).toHaveAccessibleName('Description (optional)');
  await expect(taskPage.status).toHaveAccessibleName('Status');
  await expect(taskPage.priority).toHaveAccessibleName('Priority');
  await taskPage.title.focus();
  await page.keyboard.type('Keyboard task');
  await page.keyboard.press('Tab');
  await expect(taskPage.description).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(taskPage.status).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(taskPage.priority).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(
    taskPage.form.getByRole('button', { name: 'Create task', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(taskPage.task('Keyboard task')).toBeVisible();
  const deleteButton = taskPage
    .task('Keyboard task')
    .getByRole('button', { name: 'Delete', exact: true });
  await deleteButton.focus();
  await page.keyboard.press('Enter');
  await expect(taskPage.deleteDialog).toBeVisible();
  await expect(
    taskPage.deleteDialog.getByRole('button', { name: 'Cancel', exact: true }),
  ).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(taskPage.deleteDialog.getByRole('button', { name: 'Confirm delete' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(taskPage.deleteDialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(taskPage.deleteDialog).toBeHidden();
  await expect(deleteButton).toBeFocused();
  await expect(taskPage.task('Keyboard task')).toBeVisible();
});
