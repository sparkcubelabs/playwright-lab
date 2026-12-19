import type { APIRequestContext } from '@playwright/test';
import { expect, test } from './fixtures.js';
import type { TaskInput } from '../../apps/backend/src/domain.js';

async function seed(api: APIRequestContext, data: Pick<TaskInput, 'title'> & Partial<TaskInput>) {
  const response = await api.post('/api/tasks', { data });
  expect(response.status()).toBe(201);
}

async function expectStored(api: APIRequestContext, tasks: Record<string, unknown>[]) {
  const response = await api.get('/api/tasks');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({
    tasks: tasks.map((task) => expect.objectContaining(task)),
  });
}

const expectedStatus = { TODO: 'To do', IN_PROGRESS: 'In progress', DONE: 'Done' } as const;

test('TC-E2E-FR001-01 displays every seeded title, status and priority', async ({
  taskPage,
  lab,
}) => {
  const fixtures = [
    { title: 'Review requirements', status: 'TODO', priority: 'LOW' },
    { title: 'Implement API', status: 'IN_PROGRESS', priority: 'HIGH' },
    { title: 'Finish build', status: 'DONE', priority: 'MEDIUM' },
  ] as const;
  for (const task of fixtures) await seed(lab.api, task);
  await taskPage.open();
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(fixtures.length);
  for (const task of fixtures) {
    await expect(taskPage.task(task.title)).toBeVisible();
    await expect(taskPage.task(task.title)).toContainText(
      `${expectedStatus[task.status]} · ${task.priority}`,
    );
  }
});

test('TC-E2E-FR001-02 shows empty state for a fresh backend', async ({ taskPage, lab }) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  await expect(taskPage.list).toHaveCount(0);
  await expectStored(lab.api, []);
});

test('TC-E2E-FR002-03 creates a task through the UI and persists its fields', async ({
  taskPage,
  lab,
}) => {
  await taskPage.open();
  await expect(taskPage.empty).toBeVisible();
  const input = {
    title: 'Create report',
    description: 'Synthetic data',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
  } as const;
  await taskPage.create(input);
  await expect(taskPage.task(input.title)).toContainText(input.description);
  await expect(taskPage.task(input.title)).toContainText('In progress · HIGH');
  await expectStored(lab.api, [input]);
});

test('TC-E2E-FR003-01 edits title, description and priority through the UI', async ({
  taskPage,
  lab,
}) => {
  await seed(lab.api, { title: 'Old title', description: 'Old notes', priority: 'LOW' });
  await taskPage.open();
  await taskPage.edit('Old title');
  await expect(taskPage.title).toHaveValue('Old title');
  await expect(taskPage.description).toHaveValue('Old notes');
  await taskPage.fill({ title: 'New title', description: 'Updated notes', priority: 'HIGH' });
  await taskPage.save();
  await expect(taskPage.task('New title')).toContainText('Updated notes');
  await expect(taskPage.task('New title')).toContainText('To do · HIGH');
  await expect(taskPage.task('Old title')).toHaveCount(0);
  await expectStored(lab.api, [
    { title: 'New title', description: 'Updated notes', priority: 'HIGH', status: 'TODO' },
  ]);
});

test('TC-E2E-FR004-01 confirms deletion and preserves the other task', async ({
  taskPage,
  lab,
}) => {
  await seed(lab.api, { title: 'Keep task' });
  await seed(lab.api, { title: 'Remove task' });
  await taskPage.open();
  await taskPage.requestDelete('Remove task');
  await expect(taskPage.deleteDialog).toBeVisible();
  await expect(taskPage.deleteDialog).toContainText('Remove task');
  await taskPage.deleteDialog.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(taskPage.task('Remove task')).toHaveCount(0);
  await expect(taskPage.task('Keep task')).toBeVisible();
  await expectStored(lab.api, [{ title: 'Keep task' }]);
});

test('TC-E2E-FR004-03 cancels accessible deletion confirmation without mutation', async ({
  taskPage,
  lab,
}) => {
  await seed(lab.api, { title: 'Keep this task' });
  await taskPage.open();
  await taskPage.requestDelete('Keep this task');
  await expect(taskPage.deleteDialog).toBeVisible();
  await expect(taskPage.deleteDialog).toContainText('Keep this task');
  await taskPage.deleteDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(taskPage.deleteDialog).toBeHidden();
  await expect(taskPage.task('Keep this task')).toBeVisible();
  await expectStored(lab.api, [{ title: 'Keep this task' }]);
});

test('TC-E2E-FR005-01 changes task status through the edit form', async ({ taskPage, lab }) => {
  await seed(lab.api, { title: 'Status task', status: 'TODO' });
  await taskPage.open();
  for (const status of ['IN_PROGRESS', 'DONE', 'TODO'] as const) {
    await taskPage.edit('Status task');
    await taskPage.status.selectOption(status);
    await taskPage.save();
    await expect(taskPage.task('Status task')).toContainText(`${expectedStatus[status]} · MEDIUM`);
    await expectStored(lab.api, [{ title: 'Status task', status }]);
  }
});

test('TC-E2E-FR006-01 filters by status and clears the filter', async ({ taskPage, lab }) => {
  await seed(lab.api, { title: 'Open item', status: 'TODO' });
  await seed(lab.api, { title: 'Closed item', status: 'DONE' });
  await taskPage.open();
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(2);
  await taskPage.statusFilter.selectOption('DONE');
  await expect(taskPage.task('Closed item')).toBeVisible();
  await expect(taskPage.task('Open item')).toHaveCount(0);
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(1);
  await taskPage.statusFilter.selectOption('');
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(2);
});

test('TC-E2E-FR007-01 searches case-insensitively and restores the list', async ({
  taskPage,
  lab,
}) => {
  await seed(lab.api, { title: 'API regression' });
  await seed(lab.api, { title: 'Browser smoke' });
  await taskPage.open();
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(2);
  await taskPage.search.fill('  aPi  ');
  await expect(taskPage.task('API regression')).toBeVisible();
  await expect(taskPage.task('Browser smoke')).toHaveCount(0);
  await taskPage.search.fill('no match');
  await expect(taskPage.empty).toBeVisible();
  await taskPage.search.clear();
  await expect(taskPage.list.getByRole('listitem')).toHaveCount(2);
});
