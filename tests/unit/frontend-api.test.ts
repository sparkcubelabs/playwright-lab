import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteTask, listTasks, saveTask } from '../../apps/frontend/src/api.js';
import type { Task } from '../../apps/frontend/src/types.js';

const task: Task = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Release notes',
  status: 'TODO',
  priority: 'MEDIUM',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Frontend HTTP client', () => {
  it('TC-UNIT-FR006-04 omits empty filters and returns the response list', async () => {
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValueOnce(Response.json({ tasks: [task] }));
    await expect(listTasks('', '   ', signal)).resolves.toEqual([task]);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/tasks?', { signal });
  });

  it('TC-UNIT-FR007-04 encodes trimmed search and status and forwards the signal', async () => {
    const signal = new AbortController().signal;
    fetchMock.mockResolvedValueOnce(Response.json({ tasks: [] }));
    await expect(listTasks('DONE', '  a & b + ä  ', signal)).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/tasks?status=DONE&search=a+%26+b+%2B+%C3%A4',
      { signal },
    );
  });

  it('TC-UNIT-FR002-06 sends a JSON POST for a new task', async () => {
    const input = { title: 'Release notes' };
    fetchMock.mockResolvedValueOnce(Response.json({ task }, { status: 201 }));
    await expect(saveTask(input)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  });

  it('TC-UNIT-FR003-05 sends a partial JSON PATCH for an existing task', async () => {
    const input = { description: '' };
    fetchMock.mockResolvedValueOnce(Response.json({ task: { ...task, ...input } }));
    await expect(saveTask(input, task.id)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
  });

  it('TC-UNIT-FR004-04 accepts a bodyless 204 DELETE', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(deleteTask(task.id)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`/api/tasks/${task.id}`, {
      method: 'DELETE',
    });
  });

  it('TC-UNIT-FR009-04 propagates an HTTP problem detail', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ detail: 'Invalid title.' }, { status: 400 }));
    await expect(saveTask({ title: '' })).rejects.toThrow('Invalid title.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(['not JSON', '{}', '{"detail":42}', 'null'])(
    'TC-UNIT-FR009-04 falls back to the HTTP status for unusable problem body %#',
    async (body) => {
      fetchMock.mockResolvedValueOnce(new Response(body, { status: 503 }));
      await expect(listTasks('', '', new AbortController().signal)).rejects.toThrow(
        'Request failed (503).',
      );
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );

  it('TC-UNIT-FR009-05 propagates a transport failure without retrying', async () => {
    const error = new TypeError('Network unavailable');
    fetchMock.mockRejectedValueOnce(error);
    await expect(deleteTask(task.id)).rejects.toBe(error);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('TC-UNIT-FR009-05 forwards cancellation without retrying', async () => {
    const controller = new AbortController();
    controller.abort();
    const error = controller.signal.reason;
    fetchMock.mockRejectedValueOnce(error);
    await expect(listTasks('', '', controller.signal)).rejects.toBe(error);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/tasks?', { signal: controller.signal });
  });
});
