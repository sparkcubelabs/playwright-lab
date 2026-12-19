import { useEffect, useRef, useState } from 'react';
import { Box } from 'lucide-react';
import { ThemePicker } from './ThemePicker.js';
import type { FormEvent } from 'react';
import { deleteTask, listTasks, saveTask } from './api.js';
import { priorities, statistics, statuses } from './types.js';
import type { Priority, Status, Task, TaskInput } from './types.js';

const emptyForm = (): TaskInput => ({ title: '', status: 'TODO', priority: 'MEDIUM' });
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Unexpected request failure.';

export function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<Status | ''>('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<TaskInput>(emptyForm);
  const [editing, setEditing] = useState<string>();
  const [deleting, setDeleting] = useState<Task>();
  const dialog = useRef<HTMLDialogElement>(null);
  const stats = statistics(tasks);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError('');
    listTasks(status, search, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setTasks(result);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(errorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [status, search, revision]);

  function resetForm() {
    setActionError('');
    setForm(emptyForm());
    setEditing(undefined);
  }
  async function mutate(action: () => Promise<void>) {
    setBusy(true);
    setActionError('');
    try {
      await action();
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!form.title.trim() || form.title.trim().length > 100) {
      setActionError('Title must be 1–100 characters after trimming.');
      return;
    }
    if ((form.description?.length ?? 0) > 500) {
      setActionError('Description must be at most 500 characters.');
      return;
    }
    void mutate(async () => {
      await saveTask(form, editing);
      resetForm();
    });
  }
  function edit(task: Task) {
    setEditing(task.id);
    setForm({
      title: task.title,
      ...(task.description !== undefined ? { description: task.description } : {}),
      status: task.status,
      priority: task.priority,
    });
    setActionError('');
  }
  function confirmDelete(task: Task) {
    setDeleting(task);
    dialog.current?.showModal();
  }
  function closeDelete() {
    dialog.current?.close();
    setDeleting(undefined);
  }
  return (
    <main>
      <header>
        <div className="masthead">
          <p className="eyebrow font-semibold uppercase">
            <Box aria-hidden="true" size={24} />
            Sparkcube Labs
          </p>
          <ThemePicker />
        </div>
        <h1>Sparkcube Task Manager</h1>
        <p>Tasks are stored in memory and cleared when the API restarts.</p>
      </header>
      {actionError && <p role="alert">{actionError}</p>}
      <section aria-labelledby="form-heading">
        <h2 id="form-heading">{editing ? 'Edit task' : 'Create task'}</h2>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label htmlFor="title">Title</label>
            <input
              aria-describedby="title-help"
              id="title"
              value={form.title}
              required
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
            <small id="title-help">1–100 characters after trimming spaces.</small>
            <label htmlFor="description">Description (optional)</label>
            <textarea
              id="description"
              aria-describedby="description-help"
              value={form.description ?? ''}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <small id="description-help">{form.description?.length ?? 0} / 500 characters</small>
            <label htmlFor="status">Status</label>
            <select
              id="status"
              value={form.status}
              onChange={(event) => {
                const next = statuses.find((value) => value === event.target.value);
                if (next) setForm({ ...form, status: next });
              }}
            >
              {statuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              value={form.priority}
              onChange={(event) => {
                const next: Priority | undefined = priorities.find(
                  (value) => value === event.target.value,
                );
                if (next) setForm({ ...form, priority: next });
              }}
            >
              {priorities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
            <div className="actions">
              <button type="submit" aria-busy={busy}>
                {editing ? 'Save changes' : 'Create task'}
              </button>
              {editing && (
                <button type="button" onClick={resetForm}>
                  Cancel edit
                </button>
              )}
            </div>
          </fieldset>
        </form>
      </section>
      <section aria-labelledby="tasks-heading">
        <h2 id="tasks-heading">Tasks</h2>
        <div className="filters">
          <label>
            Search tasks
            <input value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <label>
            <span id="status-filter-label">Filter by status</span>
            <select
              aria-labelledby="status-filter-label"
              value={status}
              onChange={(event) =>
                setStatus(statuses.find((value) => value === event.target.value) ?? '')
              }
            >
              <option value="">All statuses</option>
              {statuses.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <p role="status">Loading tasks…</p>
        ) : loadError ? (
          <div>
            <p role="alert">{loadError}</p>
            <button onClick={() => setRevision((value) => value + 1)}>Retry</button>
          </div>
        ) : (
          <>
            <section aria-label="Task statistics" className="statistics">
              <h3>Filtered task statistics</h3>
              <dl>
                <div>
                  <dt>Total</dt>
                  <dd>{stats.total}</dd>
                </div>
                {statuses.map((value) => (
                  <div key={value} data-status={value}>
                    <dt>{value}</dt>
                    <dd>{stats.byStatus[value]}</dd>
                  </div>
                ))}
                {priorities.map((value) => (
                  <div key={value}>
                    <dt>{value}</dt>
                    <dd>{stats.byPriority[value]}</dd>
                  </div>
                ))}
              </dl>
            </section>
            {tasks.length === 0 ? (
              <p>No tasks found.</p>
            ) : (
              <ul className="task-list">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <h3>{task.title}</h3>
                    {task.description !== undefined && <p>{task.description}</p>}
                    <p className="task-meta" data-status={task.status}>
                      {task.status} · {task.priority}
                    </p>
                    <div className="actions">
                      <button disabled={busy} onClick={() => edit(task)}>
                        Edit
                      </button>
                      <button
                        className="danger"
                        disabled={busy}
                        onClick={() => confirmDelete(task)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <dialog ref={dialog} aria-labelledby="delete-heading" onClose={() => setDeleting(undefined)}>
        <h2 id="delete-heading">Delete task?</h2>
        <p>{deleting?.title}</p>
        <p>This action permanently removes the task.</p>
        <div className="actions">
          <button type="button" autoFocus onClick={closeDelete}>
            Cancel
          </button>
          <button
            className="confirm-delete"
            disabled={busy}
            onClick={() => {
              if (!deleting) return;
              const id = deleting.id;
              closeDelete();
              void mutate(async () => {
                await deleteTask(id);
                if (editing === id) resetForm();
              });
            }}
          >
            Confirm delete
          </button>
        </div>
      </dialog>
    </main>
  );
}
