// @vitest-environment jsdom
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../apps/frontend/src/App.js';
import * as api from '../../apps/frontend/src/api.js';
import type { Task } from '../../apps/frontend/src/types.js';

vi.mock('../../apps/frontend/src/api.js', () => ({
  listTasks: vi.fn(),
  saveTask: vi.fn(),
  deleteTask: vi.fn(),
}));

const list = vi.mocked(api.listTasks);
const save = vi.mocked(api.saveTask);
const remove = vi.mocked(api.deleteTask);
const task: Task = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Review changes',
  description: 'Draft',
  status: 'TODO',
  priority: 'MEDIUM',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function change(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}
async function mount(tasks: Task[] = []) {
  list.mockResolvedValueOnce(tasks);
  render(createElement(App));
  await screen.findByRole('region', { name: 'Task statistics' });
}

beforeEach(() => {
  vi.resetAllMocks();
  list.mockResolvedValue([]);
  save.mockResolvedValue(undefined);
  remove.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Task Manager user interactions', () => {
  it('TC-INT-FR009-06 shows a load error and retries successfully', async () => {
    list.mockRejectedValueOnce(new Error('Unavailable'));
    render(createElement(App));
    expect((await screen.findByRole('alert')).textContent).toBe('Unavailable');
    click('Retry');
    await screen.findByText('No tasks found.');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('TC-INT-FR007-05 ignores a stale search response after the filter changes', async () => {
    await mount();
    let release!: (tasks: Task[]) => void;
    list.mockImplementationOnce(
      () =>
        new Promise<Task[]>((resolve) => {
          release = resolve;
        }),
    );
    change('Search tasks', 'old');
    const pending = list.mock.calls.at(-1)?.[2];
    expect(screen.getByRole('status').textContent).toContain('Loading');
    list.mockResolvedValueOnce([task]);
    change('Search tasks', 'Review');
    await screen.findByRole('heading', { name: task.title });
    expect(pending?.aborted).toBe(true);
    await act(async () => {
      release([{ ...task, title: 'Outdated' }]);
    });
    expect(screen.queryByText('Outdated')).toBeNull();
    expect(screen.getByRole('heading', { name: task.title })).toBeTruthy();
  });

  it('TC-INT-FR006-05 combines status and search and clears the status', async () => {
    await mount();
    change('Search tasks', 'draft');
    await screen.findByText('No tasks found.');
    change('Filter by status', 'DONE');
    await screen.findByText('No tasks found.');
    expect(list.mock.calls.at(-1)?.slice(0, 2)).toEqual(['DONE', 'draft']);
    change('Filter by status', '');
    await screen.findByText('No tasks found.');
    expect(list.mock.calls.at(-1)?.slice(0, 2)).toEqual(['', 'draft']);
  });

  it.each([
    ['   ', '', 'Title must be 1–100 characters after trimming.'],
    ['T'.repeat(101), '', 'Title must be 1–100 characters after trimming.'],
    ['Valid', 'D'.repeat(501), 'Description must be at most 500 characters.'],
  ])(
    'TC-INT-FR008-04 blocks invalid draft %# before sending a request',
    async (title, description, message) => {
      await mount();
      change('Title', title);
      change('Description (optional)', description);
      click('Create task');
      expect(screen.getByRole('alert').textContent).toBe(message);
      expect(save).not.toHaveBeenCalled();
    },
  );

  it('TC-INT-FR002-07 keeps a rejected draft and resets it after a successful save', async () => {
    await mount();
    save.mockRejectedValueOnce(new Error('Save failed'));
    change('Title', task.title);
    change('Description (optional)', 'Draft');
    change('Status', 'IN_PROGRESS');
    change('Priority', 'HIGH');
    click('Create task');
    expect((await screen.findByRole('alert')).textContent).toBe('Save failed');
    expect(screen.getByDisplayValue(task.title)).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(1);
    const input = {
      title: task.title,
      description: 'Draft',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
    } as const;
    list.mockResolvedValueOnce([{ ...task, ...input }]);
    click('Create task');
    await screen.findByRole('heading', { name: task.title });
    expect(save).toHaveBeenLastCalledWith(input, undefined);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByDisplayValue(task.title)).toBeNull();
  });

  it('TC-INT-FR003-06 clears stale validation feedback when cancelling an edit', async () => {
    await mount([task]);
    click('Edit');
    change('Title', '   ');
    click('Save changes');
    expect(screen.getByRole('alert')).toBeTruthy();
    click('Cancel edit');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: 'Create task' })).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it('TC-INT-FR003-07 updates the selected task and refreshes the list', async () => {
    await mount([task]);
    click('Edit');
    change('Title', 'Reviewed');
    list.mockResolvedValueOnce([{ ...task, title: 'Reviewed' }]);
    click('Save changes');
    await screen.findByRole('heading', { name: 'Reviewed' });
    expect(save).toHaveBeenCalledExactlyOnceWith(
      { title: 'Reviewed', description: 'Draft', priority: 'MEDIUM', status: 'TODO' },
      task.id,
    );
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  it('TC-INT-FR004-05 keeps a task after a failed delete and clears the editor on success', async () => {
    await mount([task]);
    click('Edit');
    remove.mockRejectedValueOnce(new Error('Delete failed'));
    click('Delete');
    click('Confirm delete');
    expect((await screen.findByRole('alert')).textContent).toBe('Delete failed');
    expect(screen.getByRole('heading', { name: task.title })).toBeTruthy();
    click('Delete');
    click('Confirm delete');
    await screen.findByText('No tasks found.');
    expect(remove).toHaveBeenCalledTimes(2);
    expect(remove).toHaveBeenLastCalledWith(task.id);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
  });

  it('TC-INT-FR009-07 aborts a pending request on unmount', async () => {
    list.mockImplementationOnce(() => new Promise<Task[]>(() => {}));
    const { unmount } = render(createElement(App));
    const signal = list.mock.calls[0]?.[2];
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
  });

  it('TC-INT-FR002-08 disables duplicate submissions while a write is pending', async () => {
    await mount();
    let finish!: () => void;
    save.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    change('Title', task.title);
    click('Create task');
    const button = screen.getByRole('button', { name: 'Create task' });
    expect(button.matches(':disabled')).toBe(true);
    fireEvent.submit(screen.getByLabelText('Title').closest('form')!);
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish();
    });
    await waitFor(() => expect(button.matches(':disabled')).toBe(false));
  });
});

describe('Task editor and list recovery', () => {
  it('shows a safe fallback for a non-Error failure and recovers on retry', async () => {
    list.mockRejectedValueOnce('internal transport detail').mockResolvedValueOnce([task]);
    render(createElement(App));
    expect((await screen.findByRole('alert')).textContent).toBe('Unexpected request failure.');
    click('Retry');
    await screen.findByRole('heading', { name: task.title });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('ignores a rejected obsolete request after a newer search succeeds', async () => {
    await mount();
    let fail: (error: Error) => void = () => {
      throw new Error('Old request never started');
    };
    list.mockImplementationOnce(
      () =>
        new Promise<Task[]>((_resolve, reject) => {
          fail = reject;
        }),
    );
    change('Search tasks', 'old');
    const signal = list.mock.calls.at(-1)?.[2];
    list.mockResolvedValueOnce([task]);
    change('Search tasks', 'Review');
    await screen.findByRole('heading', { name: task.title });
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      fail(new Error('Outdated failure'));
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('heading', { name: task.title })).toBeTruthy();
  });

  it('keeps a missing description absent during a title-only edit', async () => {
    const original = { ...task };
    delete original.description;
    await mount([original]);
    click('Edit');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Description (optional)').value).toBe('');
    change('Title', 'Renamed');
    list.mockResolvedValueOnce([{ ...original, title: 'Renamed' }]);
    click('Save changes');
    await screen.findByRole('heading', { name: 'Renamed' });
    expect(save.mock.calls[0]?.[0]).toStrictEqual({
      title: 'Renamed',
      status: 'TODO',
      priority: 'MEDIUM',
    });
    expect(save.mock.calls[0]?.[1]).toBe(original.id);
  });

  it('keeps an unsaved draft while deleting an unrelated task', async () => {
    await mount([task]);
    change('Title', 'Pending draft');
    click('Delete');
    click('Confirm delete');
    await screen.findByText('No tasks found.');
    expect(remove).toHaveBeenCalledExactlyOnceWith(task.id);
    expect(screen.getByDisplayValue('Pending draft')).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  it('accepts both maximum lengths and preserves the description', async () => {
    await mount();
    const title = 'T'.repeat(100);
    const description = 'D'.repeat(500);
    change('Title', title);
    change('Description (optional)', description);
    list.mockResolvedValueOnce([{ ...task, title, description }]);
    click('Create task');
    await screen.findByRole('heading', { name: title });
    expect(save).toHaveBeenCalledExactlyOnceWith(
      { title, description, status: 'TODO', priority: 'MEDIUM' },
      undefined,
    );
  });

  it('preserves the last valid choices if a select loses its selection', async () => {
    await mount();
    change('Title', 'Valid choices');
    change('Status', 'IN_PROGRESS');
    change('Priority', 'HIGH');
    change('Status', '');
    change('Priority', '');
    click('Create task');
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    await screen.findByText('No tasks found.');
    expect(save).toHaveBeenCalledExactlyOnceWith(
      { title: 'Valid choices', status: 'IN_PROGRESS', priority: 'HIGH' },
      undefined,
    );
  });

  it('distinguishes an empty project from an empty filtered list', async () => {
    await mount();
    expect(screen.getByText(/create your first task/i)).toBeTruthy();
    change('Filter by status', 'DONE');
    await screen.findByText(/change the status filter/i);
    change('Filter by status', '');
    await screen.findByText(/create your first task/i);
    change('Search tasks', 'absent');
    await screen.findByText(/clear the search/i);
    expect(list.mock.calls.at(-1)?.slice(0, 2)).toEqual(['', 'absent']);
  });
});
