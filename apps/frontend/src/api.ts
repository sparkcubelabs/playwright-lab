import type { Status, Task, TaskInput } from './types.js';

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    const problem: unknown = await response.json().catch(() => undefined);
    const detail =
      typeof problem === 'object' &&
      problem !== null &&
      'detail' in problem &&
      typeof problem.detail === 'string'
        ? problem.detail
        : `Request failed (${response.status}).`;
    throw new Error(detail);
  }
  return response;
}
export async function listTasks(status: Status | '', search: string, signal: AbortSignal) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
  const response = await request(`/tasks?${params}`, { signal });
  // The backend owns the response contract; API tests verify its runtime schema.
  const data: { tasks: Task[] } = await response.json();
  return data.tasks;
}
export async function saveTask(input: Partial<TaskInput>, id?: string) {
  await request(id ? `/tasks/${id}` : '/tasks', {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}
export async function deleteTask(id: string) {
  await request(`/tasks/${id}`, { method: 'DELETE' });
}
