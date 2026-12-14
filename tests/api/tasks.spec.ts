import {
  createTask,
  expect,
  expectProblem,
  listTasks,
  missingId,
  readTask,
  tasksPath,
  test,
} from './fixtures.js';

test('TC-API-FR001-01 lists exact task objects', async ({ lab }) => {
  const { api } = lab;
  expect(await listTasks(api)).toEqual([]);
  const first = await createTask(api, { title: 'First', status: 'TODO' });
  const second = await createTask(api, { title: 'Second', status: 'DONE' });
  expect((await listTasks(api)).sort((a, b) => a.id.localeCompare(b.id))).toEqual(
    [first, second].sort((a, b) => a.id.localeCompare(b.id)),
  );
});

test('TC-API-FR002-01 creates and retrieves explicit fields', async ({ lab }) => {
  const { api } = lab;
  const input = {
    title: 'Implement API tests',
    description: 'Contract checks',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
  };
  const task = await createTask(api, input);
  expect(task).toMatchObject(input);
  expect(await readTask(await api.get(`${tasksPath}/${task.id}`))).toEqual(task);
});

test('TC-API-FR002-02 rejects empty and oversized title', async ({ lab }) => {
  const { api } = lab;
  for (const title of ['', 'a'.repeat(101)]) {
    await expectProblem(await api.post(tasksPath, { data: { title } }), 400);
    expect(await listTasks(api)).toEqual([]);
  }
});

test('TC-API-FR003-01 updates supplied fields', async ({ lab }) => {
  const { api } = lab;
  const original = await createTask(api, { title: 'Original' });
  const input = { title: 'Edited', description: 'New description', priority: 'HIGH' };
  const updated = await readTask(await api.patch(`${tasksPath}/${original.id}`, { data: input }));
  expect(updated).toMatchObject({
    ...input,
    id: original.id,
    createdAt: original.createdAt,
    status: original.status,
  });
  expect(await readTask(await api.get(`${tasksPath}/${original.id}`))).toEqual(updated);
});

test('TC-API-FR003-02 returns 404 for missing update target', async ({ lab }) => {
  const { api } = lab;
  await expectProblem(
    await api.patch(`${tasksPath}/${missingId}`, { data: { title: 'Missing' } }),
    404,
  );
  expect(await listTasks(api)).toEqual([]);
});

test('TC-API-FR003-03 rejects invalid edit without changing task', async ({ lab }) => {
  const { api } = lab;
  const original = await createTask(api, { title: 'Original' });
  await expectProblem(await api.patch(`${tasksPath}/${original.id}`, { data: { title: '' } }), 400);
  expect(await readTask(await api.get(`${tasksPath}/${original.id}`))).toEqual(original);
});

test('TC-API-FR004-01 deletes only the selected task', async ({ lab }) => {
  const { api } = lab;
  const removed = await createTask(api, { title: 'Remove' });
  const retained = await createTask(api, { title: 'Keep' });
  const response = await api.delete(`${tasksPath}/${removed.id}`);
  expect(response.status()).toBe(204);
  expect(await response.text()).toBe('');
  expect(await listTasks(api)).toEqual([retained]);
  await expectProblem(await api.get(`${tasksPath}/${removed.id}`), 404);
});

test('TC-API-FR004-02 returns 404 for missing deletion target', async ({ lab }) => {
  const { api } = lab;
  const retained = await createTask(api, { title: 'Keep' });
  await expectProblem(await api.delete(`${tasksPath}/${missingId}`), 404);
  expect(await listTasks(api)).toEqual([retained]);
});

test('TC-API-FR005-01 supports every status transition', async ({ lab }) => {
  const { api } = lab;
  const task = await createTask(api, { title: 'Transition' });
  for (const status of ['IN_PROGRESS', 'DONE', 'TODO']) {
    const updated = await readTask(
      await api.patch(`${tasksPath}/${task.id}`, { data: { status } }),
    );
    expect(updated.status).toBe(status);
    expect(await readTask(await api.get(`${tasksPath}/${task.id}`))).toEqual(updated);
  }
});

test('TC-API-FR005-02 rejects invalid status without mutation', async ({ lab }) => {
  const { api } = lab;
  const task = await createTask(api, { title: 'Keep' });
  await expectProblem(
    await api.patch(`${tasksPath}/${task.id}`, { data: { status: 'UNKNOWN' } }),
    400,
  );
  expect(await readTask(await api.get(`${tasksPath}/${task.id}`))).toEqual(task);
});

test('TC-API-FR006-01 returns exactly the selected status', async ({ lab }) => {
  const { api } = lab;
  const todo = await createTask(api, { title: 'A', status: 'TODO' });
  const progress = await createTask(api, { title: 'B', status: 'IN_PROGRESS' });
  const done = await createTask(api, { title: 'C', status: 'DONE' });
  expect(await listTasks(api, '?status=TODO')).toEqual([todo]);
  expect(await listTasks(api, '?status=IN_PROGRESS')).toEqual([progress]);
  expect(await listTasks(api, '?status=DONE')).toEqual([done]);
});

test('TC-API-FR006-02 returns all tasks when status is omitted', async ({ lab }) => {
  const { api } = lab;
  const a = await createTask(api, { title: 'A', status: 'TODO' });
  const b = await createTask(api, { title: 'B', status: 'DONE' });
  const tasks = await listTasks(api);
  expect(tasks).toHaveLength(2);
  expect(tasks).toEqual(expect.arrayContaining([a, b]));
});

test('TC-API-FR007-01 matches case-insensitive title substrings', async ({ lab }) => {
  const { api } = lab;
  const match = await createTask(api, { title: 'Write API tests' });
  await createTask(api, { title: 'Other', description: 'API tests' });
  expect(await listTasks(api, '?search=aPi%20TeSt')).toEqual([match]);
});

test('TC-API-FR007-02 empty search returns all tasks', async ({ lab }) => {
  const { api } = lab;
  const a = await createTask(api, { title: 'A' });
  const b = await createTask(api, { title: 'B' });
  const tasks = await listTasks(api, '?search=');
  expect(tasks).toHaveLength(2);
  expect(tasks).toEqual(expect.arrayContaining([a, b]));
});

test('TC-API-FR007-03 nonmatching search returns an empty list', async ({ lab }) => {
  const { api } = lab;
  await createTask(api, { title: 'Present' });
  expect(await listTasks(api, '?search=absent')).toEqual([]);
});

test('TC-API-FR008-01 rejects whitespace-only title', async ({ lab }) => {
  const { api } = lab;
  await expectProblem(await api.post(tasksPath, { data: { title: ' \t\n ' } }), 400);
  expect(await listTasks(api)).toEqual([]);
});

test('TC-API-FR008-03 rejects oversized description', async ({ lab }) => {
  const { api } = lab;
  const valid = await createTask(api, { title: 'Valid', description: 'a'.repeat(500) });
  await expectProblem(
    await api.post(tasksPath, { data: { title: 'Invalid', description: 'a'.repeat(501) } }),
    400,
  );
  expect(await listTasks(api)).toEqual([valid]);
});
