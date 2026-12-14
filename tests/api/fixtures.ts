import { createServer } from 'node:http';
import { once } from 'node:events';
import { test as base, expect } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { createApp } from '../../apps/backend/src/app.js';
import { InMemoryTaskRepository, TaskService } from '../../apps/backend/src/domain.js';
import type { Task } from '../../apps/backend/src/domain.js';

class TestRepository extends InMemoryTaskRepository {
  failReads = false;

  override list(): Task[] {
    if (this.failReads) throw new Error('internal-test-secret');
    return super.list();
  }
}

interface Lab {
  api: APIRequestContext;
  repository: TestRepository;
}

// A fresh real HTTP server per test; port 0 lets the OS allocate a free port.
export const test = base.extend<{ lab: Lab }>({
  lab: async ({ playwright }, use) => {
    const repository = new TestRepository();
    const server = createServer(createApp(new TaskService(repository)));
    const listening = once(server, 'listening');
    server.listen(0, '127.0.0.1');
    await listening;
    try {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Expected TCP address.');
      const api = await playwright.request.newContext({
        baseURL: `http://127.0.0.1:${address.port}`,
        timeout: 10_000,
      });
      try {
        await use({ api, repository });
      } finally {
        await api.dispose();
      }
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
  },
});

export { expect };
export const tasksPath = '/api/tasks';
export const missingId = '00000000-0000-4000-8000-000000000099';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isTask(value: unknown): value is Task {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    (value.description === undefined || typeof value.description === 'string') &&
    (value.status === 'TODO' || value.status === 'IN_PROGRESS' || value.status === 'DONE') &&
    (value.priority === 'LOW' || value.priority === 'MEDIUM' || value.priority === 'HIGH') &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function assertTaskShape(task: Task): void {
  expect(task.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(new Date(task.createdAt).toISOString()).toBe(task.createdAt);
  expect(new Date(task.updatedAt).toISOString()).toBe(task.updatedAt);
  expect(Object.keys(task).sort()).toEqual(
    [
      'id',
      'title',
      'status',
      'priority',
      'createdAt',
      'updatedAt',
      ...(task.description === undefined ? [] : ['description']),
    ].sort(),
  );
}

export async function readTask(response: APIResponse, status = 200): Promise<Task> {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toMatch(/^application\/json(?:;|$)/i);
  const body: unknown = await response.json();
  if (!isRecord(body) || !isTask(body.task)) throw new Error('Invalid task response shape.');
  expect(Object.keys(body)).toEqual(['task']);
  assertTaskShape(body.task);
  return body.task;
}

export async function createTask(api: APIRequestContext, data: object): Promise<Task> {
  return readTask(await api.post(tasksPath, { data }), 201);
}

export async function listTasks(api: APIRequestContext, query = ''): Promise<Task[]> {
  const response = await api.get(`${tasksPath}${query}`);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toMatch(/^application\/json(?:;|$)/i);
  const body: unknown = await response.json();
  if (!isRecord(body) || !Array.isArray(body.tasks) || !body.tasks.every(isTask)) {
    throw new Error('Invalid task list response shape.');
  }
  expect(Object.keys(body)).toEqual(['tasks']);
  for (const task of body.tasks) assertTaskShape(task);
  return body.tasks;
}

export async function expectProblem(response: APIResponse, status: 400 | 404 | 500): Promise<void> {
  const titles = { 400: 'Bad Request', 404: 'Not Found', 500: 'Internal Server Error' };
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toMatch(/^application\/problem\+json(?:;|$)/i);
  const body: unknown = await response.json();
  expect(body).toMatchObject({ type: 'about:blank', title: titles[status], status });
  if (!isRecord(body)) throw new Error('Invalid problem response.');
  expect(typeof body.detail).toBe('string');
  expect(body.detail).not.toBe('');
  expect(
    Object.keys(body).filter(
      (key) => !['type', 'title', 'status', 'detail', 'errors'].includes(key),
    ),
  ).toEqual([]);
  if ('errors' in body) {
    expect(Array.isArray(body.errors)).toBe(true);
    if (!Array.isArray(body.errors)) throw new Error('Invalid field errors.');
    expect(body.errors.length).toBeGreaterThan(0);
    for (const error of body.errors) {
      expect(error).toEqual({ field: expect.any(String), message: expect.any(String) });
    }
  }
  expect(await response.text()).not.toContain('internal-test-secret');
}
