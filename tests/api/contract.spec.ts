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

test('TC-API-CONTRACT-01 health returns the exact response', async ({ lab }) => {
  const { api } = lab;
  const response = await api.get('/api/health');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^application\/json(?:;|$)/i);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('TC-API-CONTRACT-02 retrieves task or returns 404', async ({ lab }) => {
  const { api } = lab;
  const task = await createTask(api, { title: 'Present' });
  expect(await readTask(await api.get(`${tasksPath}/${task.id}`))).toEqual(task);
  await expectProblem(await api.get(`${tasksPath}/${missingId}`), 404);
});

test('TC-API-CONTRACT-03 rejects pagination parameters', async ({ lab }) => {
  const { api } = lab;
  for (const query of ['page=1', 'limit=10', 'offset=0']) {
    await expectProblem(await api.get(`${tasksPath}?${query}`), 400);
  }
});

test('TC-API-CONTRACT-04 generates defaults and server fields', async ({ lab }) => {
  const { api } = lab;
  const task = await createTask(api, { title: '  Trimmed  ' });
  expect(task).toEqual({
    title: 'Trimmed',
    status: 'TODO',
    priority: 'MEDIUM',
    id: expect.any(String),
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
  });
  expect(task.createdAt).toBe(task.updatedAt);
  const next = await createTask(api, { title: 'Second' });
  expect(next.id).not.toBe(task.id);
});

test('TC-API-CONTRACT-05 rejects invalid create requests', async ({ lab }) => {
  const { api } = lab;
  const invalid = [
    {},
    { title: null },
    { title: 42 },
    { title: 'Valid', extra: true },
    { title: 'Valid', id: missingId },
    { title: 'Valid', createdAt: '2026-01-01T00:00:00.000Z' },
    { title: 'Valid', updatedAt: '2026-01-01T00:00:00.000Z' },
    { title: 'Valid', description: null },
    { title: 'Valid', description: 12 },
    { title: 'Valid', status: 'BAD' },
    { title: 'Valid', status: null },
    { title: 'Valid', priority: 'BAD' },
    { title: 'Valid', priority: 1 },
  ];
  for (const data of invalid) {
    await expectProblem(await api.post(tasksPath, { data }), 400);
    expect(await listTasks(api)).toEqual([]);
  }
  for (const data of ['{', 'null', '[]', '42', '"text"']) {
    await expectProblem(
      await api.post(tasksPath, {
        data: Buffer.from(data),
        headers: { 'Content-Type': 'application/json' },
      }),
      400,
    );
    expect(await listTasks(api)).toEqual([]);
  }
});

test('TC-API-CONTRACT-06 validates PATCH atomically and preserves omitted fields', async ({
  lab,
}) => {
  const { api } = lab;
  const original = await createTask(api, {
    title: 'Original',
    description: 'Keep',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
  });
  const path = `${tasksPath}/${original.id}`;
  const cleared = await readTask(await api.patch(path, { data: { description: '' } }));
  expect(cleared).toEqual({ ...original, description: '', updatedAt: cleared.updatedAt });
  expect(Date.parse(cleared.updatedAt)).toBeGreaterThan(Date.parse(original.updatedAt));
  for (const data of [
    {},
    { title: 'Would change', priority: 'INVALID' },
    { title: null },
    { title: 3 },
    { description: null },
    { unknown: 'x' },
    { id: missingId },
    { createdAt: 'x' },
    { updatedAt: 'x' },
  ]) {
    await expectProblem(await api.patch(path, { data }), 400);
    expect(await readTask(await api.get(path))).toEqual(cleared);
  }
  for (const data of ['{', 'null', '[]', '42', '"text"']) {
    await expectProblem(
      await api.patch(path, {
        data: Buffer.from(data),
        headers: { 'Content-Type': 'application/json' },
      }),
      400,
    );
    expect(await readTask(await api.get(path))).toEqual(cleared);
  }
});

test('TC-API-CONTRACT-07 distinguishes malformed and missing UUIDs', async ({ lab }) => {
  const { api } = lab;
  const retained = await createTask(api, { title: 'Keep' });
  for (const [id, status] of [
    ['bad-id', 400],
    [missingId, 404],
  ] as const) {
    const path = `${tasksPath}/${id}`;
    await expectProblem(await api.get(path), status);
    await expectProblem(await api.patch(path, { data: { title: 'Change' } }), status);
    await expectProblem(await api.delete(path), status);
    expect(await listTasks(api)).toEqual([retained]);
  }
});

test('TC-API-CONTRACT-08 enforces literal search, AND filters and query validation', async ({
  lab,
}) => {
  const { api } = lab;
  const matching = await createTask(api, { title: 'A.*B', status: 'TODO' });
  const wrongStatus = await createTask(api, { title: 'a.*b', status: 'DONE' });
  const wrongTitle = await createTask(api, { title: 'AXXB', status: 'TODO' });
  expect(await listTasks(api, '?search=%20a.*b%20&status=TODO')).toEqual([matching]);
  const all = await listTasks(api, '?search=%20%20');
  expect(all).toHaveLength(3);
  expect(all).toEqual(expect.arrayContaining([matching, wrongStatus, wrongTitle]));
  for (const query of [
    'status=BAD',
    'status=TODO&status=DONE',
    'search=a&search=b',
    'priority=HIGH',
  ]) {
    await expectProblem(await api.get(`${tasksPath}?${query}`), 400);
  }
});

test('TC-API-CONTRACT-09 sorts by time then ID using controlled fixtures', async ({ lab }) => {
  const earlier = '2026-01-01T00:00:00.000Z';
  const later = '2026-01-02T00:00:00.000Z';
  const common = { title: 'Fixture', status: 'TODO', priority: 'MEDIUM' } as const;
  const a = {
    ...common,
    id: '00000000-0000-4000-8000-000000000001',
    createdAt: later,
    updatedAt: later,
  };
  const b = {
    ...common,
    id: '00000000-0000-4000-8000-000000000002',
    createdAt: later,
    updatedAt: later,
  };
  const c = {
    ...common,
    id: '00000000-0000-4000-8000-000000000003',
    createdAt: earlier,
    updatedAt: earlier,
  };
  for (const task of [c, b, a]) lab.repository.save(task);
  expect(await listTasks(lab.api)).toEqual([a, b, c]);
});

test('TC-API-NFR004-01 returns safe RFC 9457 errors including unexpected failure', async ({
  lab,
}) => {
  const response = await lab.api.post(tasksPath, { data: { title: '' } });
  await expectProblem(response, 400);
  expect(await response.json()).toMatchObject({
    errors: [{ field: 'title', message: expect.any(String) }],
  });
  await expectProblem(await lab.api.get(`${tasksPath}/${missingId}`), 404);
  lab.repository.failReads = true;
  const failed = await lab.api.get(tasksPath);
  await expectProblem(failed, 500);
  expect(await failed.json()).toEqual({
    type: 'about:blank',
    title: 'Internal Server Error',
    status: 500,
    detail: 'Unexpected server error.',
  });
});
