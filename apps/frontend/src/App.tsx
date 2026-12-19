import { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Select,
  Spinner,
  StatCard,
  TextArea,
  TextField,
} from './ui.js';
import { AppShell } from './AppShell.js';
import type { FormEvent } from 'react';
import { deleteTask, listTasks, saveTask } from './api.js';
import { priorities, statistics, statuses } from './types.js';
import type { Priority, Status, Task, TaskInput } from './types.js';

const statusLabels: Record<Status, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  DONE: 'Done',
};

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
  return (
    <AppShell>
      {actionError && <Alert>{actionError}</Alert>}
      <Card headingId="form-heading" title={editing ? 'Edit task' : 'Create task'}>
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <TextField
              label="Title"
              hint="1–100 characters after trimming spaces."
              id="title"
              value={form.title}
              required
              onChange={(event) => setForm({ ...form, title: event.target.value })}
            />
            <TextArea
              id="description"
              label="Description (optional)"
              hint={`${form.description?.length ?? 0} / 500 characters`}
              value={form.description ?? ''}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
            />
            <Select
              label="Status"
              id="status"
              value={form.status}
              onChange={(event) => {
                const next = statuses.find((value) => value === event.target.value);
                if (next) setForm({ ...form, status: next });
              }}
            >
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {statusLabels[value]}
                </option>
              ))}
            </Select>
            <Select
              label="Priority"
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
            </Select>
            <div className="actions">
              <Button type="submit" variant="primary" loading={busy}>
                {editing ? 'Save changes' : 'Create task'}
              </Button>
              {editing && (
                <Button type="button" onClick={resetForm}>
                  Cancel edit
                </Button>
              )}
            </div>
          </fieldset>
        </form>
      </Card>
      <Card headingId="tasks-heading" title="Tasks">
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
                <option key={value} value={value}>
                  {statusLabels[value]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <Spinner label="Loading tasks…" />
        ) : loadError ? (
          <div>
            <Alert>{loadError}</Alert>
            <Button onClick={() => setRevision((value) => value + 1)}>Retry</Button>
          </div>
        ) : (
          <>
            <section aria-label="Task statistics" className="statistics">
              <h3>Filtered task statistics</h3>
              <dl>
                <StatCard label="Total" value={stats.total} />
                {statuses.map((value) => (
                  <StatCard
                    key={value}
                    label={statusLabels[value]}
                    status={value}
                    value={stats.byStatus[value]}
                  />
                ))}
                {priorities.map((value) => (
                  <StatCard key={value} label={value} value={stats.byPriority[value]} />
                ))}
              </dl>
            </section>
            {tasks.length === 0 ? (
              <EmptyState>
                <span>No tasks found.</span>{' '}
                {status || search.trim()
                  ? 'Clear the search or change the status filter.'
                  : 'Use the task form to create your first task.'}
              </EmptyState>
            ) : (
              <ul className="task-list">
                {tasks.map((task) => (
                  <li key={task.id}>
                    <h3>{task.title}</h3>
                    {task.description !== undefined && <p>{task.description}</p>}
                    <Badge status={task.status}>
                      {statusLabels[task.status]} · {task.priority}
                    </Badge>
                    <div className="actions">
                      <Button disabled={busy} onClick={() => edit(task)}>
                        Edit
                      </Button>
                      <ConfirmDialog
                        trigger="Delete"
                        title="Delete task?"
                        subject={task.title}
                        description="This action permanently removes the task."
                        confirmLabel="Confirm delete"
                        disabled={busy}
                        onConfirm={() => {
                          void mutate(async () => {
                            await deleteTask(task.id);
                            if (editing === task.id) resetForm();
                          });
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Card>
    </AppShell>
  );
}
