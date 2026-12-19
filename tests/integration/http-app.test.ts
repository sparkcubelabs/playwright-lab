import { once } from 'node:events';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../apps/backend/src/app.js';
import { InMemoryTaskRepository, TaskService } from '../../apps/backend/src/domain.js';
import type { FieldError } from '../../apps/backend/src/domain.js';

const timestamp = '2026-01-01T00:00:00.000Z';
const missingId = '00000000-0000-4000-8000-000000000099';

let server: Server;
let baseURL: string;
let repository: InMemoryTaskRepository;
let service: TaskService;

beforeEach(async () => {
  let sequence = 0;
  repository = new InMemoryTaskRepository();
  service = new TaskService(
    repository,
    () => new Date(timestamp),
    () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
  );
  server = createServer(createApp(service));
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected TCP address.');
  baseURL = `http://127.0.0.1:${address.port}`;
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
      server.closeAllConnections();
    });
  }
});

function request(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${baseURL}/api${path}`, { ...init, signal: AbortSignal.timeout(5000) });
}

function jsonRequest(method: 'POST' | 'PATCH', body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

async function expectJson(response: Response, status: number, body: unknown): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toMatch(/^application\/json(?:;|$)/i);
  expect(await response.json()).toEqual(body);
}

async function expectProblem(
  response: Response,
  status: number,
  title: string,
  detail: string,
  errors?: FieldError[],
): Promise<void> {
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toMatch(/^application\/problem\+json(?:;|$)/i);
  expect(await response.json()).toEqual({
    type: 'about:blank',
    title,
    status,
    detail,
    ...(errors ? { errors } : {}),
  });
}

describe('Express HTTP adapter with a real isolated task service', () => {
  it('TC-API-CONTRACT-10 returns the documented health response', async () => {
    await expectJson(await request('/health'), 200, { status: 'ok' });
  });

  it('TC-INT-FR002-04 exposes persistent CRUD behavior through HTTP', async () => {
    const task = {
      id: '00000000-0000-4000-8000-000000000001',
      title: 'Release notes',
      description: 'Draft',
      status: 'TODO',
      priority: 'MEDIUM',
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await expectJson(
      await request(
        '/tasks',
        jsonRequest('POST', { title: ' Release notes ', description: 'Draft' }),
      ),
      201,
      { task },
    );
    await expectJson(await request(`/tasks/${task.id}`), 200, { task });
    const updated = { ...task, status: 'DONE', updatedAt: '2026-01-01T00:00:00.001Z' };
    await expectJson(
      await request(`/tasks/${task.id}`, jsonRequest('PATCH', { status: 'DONE' })),
      200,
      { task: updated },
    );
    await expectJson(await request('/tasks'), 200, { tasks: [updated] });

    const deleted = await request(`/tasks/${task.id}`, { method: 'DELETE' });
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe('');
    await expectJson(await request('/tasks'), 200, { tasks: [] });
  });

  it('TC-INT-FR006-03 parses HTTP filters and returns the exact matching set', async () => {
    const match = service.create({ title: 'Alpha & release', status: 'TODO' });
    service.create({ title: 'Alpha & done', status: 'DONE' });
    service.create({ title: 'Beta', status: 'TODO' });
    await expectJson(await request('/tasks?status=TODO&search=%20ALPHA%20%26%20'), 200, {
      tasks: [match],
    });
  });

  it('TC-INT-FR002-05 maps validation errors to problem details without insertion', async () => {
    await expectProblem(
      await request('/tasks', jsonRequest('POST', { title: ' ' })),
      400,
      'Bad Request',
      'Task validation failed.',
      [{ field: 'title', message: 'Title must be 1–100 characters.' }],
    );
    await expectJson(await request('/tasks'), 200, { tasks: [] });
  });

  it('TC-INT-FR003-04 rejects an invalid HTTP update without changing stored data', async () => {
    const task = service.create({ title: 'Original', description: 'Keep' });
    await expectProblem(
      await request(
        `/tasks/${task.id}`,
        jsonRequest('PATCH', { title: 'Changed', priority: 'INVALID' }),
      ),
      400,
      'Bad Request',
      'Task validation failed.',
      [{ field: 'priority', message: 'Invalid priority.' }],
    );
    await expectJson(await request(`/tasks/${task.id}`), 200, { task });
  });

  it.each([
    { name: 'malformed JSON', body: '{"title":"incomplete"' },
    {
      name: 'oversized JSON',
      body: JSON.stringify({ title: 'Task', description: 'x'.repeat(17000) }),
    },
  ])('TC-API-CONTRACT-11 maps $name to a safe 400 response', async ({ body }) => {
    await expectProblem(
      await request('/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      }),
      400,
      'Bad Request',
      'Invalid request body.',
    );
    await expectJson(await request('/tasks'), 200, { tasks: [] });
  });

  it.each([
    { path: '/not-found', status: 404, title: 'Not Found', detail: 'Resource not found.' },
    { path: `/tasks/${missingId}`, status: 404, title: 'Not Found', detail: 'Task not found.' },
    { path: '/tasks/bad-id', status: 400, title: 'Bad Request', detail: 'Malformed task UUID.' },
  ])('TC-API-CONTRACT-12 maps $path to $status', async ({ path, status, title, detail }) => {
    await expectProblem(await request(path), status, title, detail);
  });

  it('TC-INT-NFR004-03 redacts unexpected backend failures from problem details', async () => {
    vi.spyOn(repository, 'list').mockImplementation(() => {
      throw new Error('synthetic internal stack detail');
    });
    await expectProblem(
      await request('/tasks'),
      500,
      'Internal Server Error',
      'Unexpected server error.',
    );
  });
});

describe('HTTP failure isolation and recovery', () => {
  it('rejects repeated status filters even when the two values are identical', async () => {
    const task = service.create({ title: 'Unfiltered' });
    await expectProblem(
      await request('/tasks?status=TODO&status=TODO'),
      400,
      'Bad Request',
      'Invalid, repeated or unsupported query parameter.',
    );
    await expectJson(await request('/tasks'), 200, { tasks: [task] });
  });

  it('rejects a mixed valid and immutable update without applying the valid prefix', async () => {
    const task = service.create({ title: 'Original' });
    const path = '/tasks/' + task.id;
    await expectProblem(
      await request(path, jsonRequest('PATCH', { title: 'Changed', createdAt: timestamp })),
      400,
      'Bad Request',
      'Task validation failed.',
      [{ field: 'createdAt', message: 'Unknown or immutable field.' }],
    );
    await expectJson(await request(path), 200, { task });
  });

  it('redacts a failed write and allows a later clean creation', async () => {
    vi.spyOn(repository, 'save').mockImplementationOnce(() => {
      throw new Error('synthetic write detail');
    });
    const input = { title: 'Retry' };
    await expectProblem(
      await request('/tasks', jsonRequest('POST', input)),
      500,
      'Internal Server Error',
      'Unexpected server error.',
    );
    await expectJson(await request('/tasks'), 200, { tasks: [] });
    const retry = await request('/tasks', jsonRequest('POST', input));
    expect(retry.status).toBe(201);
    expect(await retry.json()).toMatchObject({ task: input });
    expect(repository.list()).toEqual([expect.objectContaining(input)]);
  });

  it('keeps the task accessible after a failed delete and permits a retry', async () => {
    const task = service.create({ title: 'Keep until deleted' });
    const path = '/tasks/' + task.id;
    vi.spyOn(repository, 'delete').mockImplementationOnce(() => {
      throw new Error('synthetic delete detail');
    });
    await expectProblem(
      await request(path, { method: 'DELETE' }),
      500,
      'Internal Server Error',
      'Unexpected server error.',
    );
    await expectJson(await request(path), 200, { task });
    const retry = await request(path, { method: 'DELETE' });
    expect(retry.status).toBe(204);
    expect(await retry.text()).toBe('');
    await expectProblem(await request(path), 404, 'Not Found', 'Task not found.');
  });
});
