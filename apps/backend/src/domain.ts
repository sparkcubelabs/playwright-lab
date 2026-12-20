import { randomUUID } from 'node:crypto';

export const statuses = ['TODO', 'IN_PROGRESS', 'DONE'] as const;
export const priorities = ['LOW', 'MEDIUM', 'HIGH'] as const;
export type Status = (typeof statuses)[number];
export type Priority = (typeof priorities)[number];
export interface TaskInput {
  title: string;
  description?: string;
  status: Status;
  priority: Priority;
}
export interface Task extends TaskInput {
  id: string;
  createdAt: string;
  updatedAt: string;
}
export interface TaskFilter {
  status?: Status;
  search?: string;
}
export interface FieldError {
  field: string;
  message: string;
}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors?: FieldError[],
  ) {
    super(message);
  }
}

export function isStatus(value: unknown): value is Status {
  return statuses.some((status) => status === value);
}
export function isPriority(value: unknown): value is Priority {
  return priorities.some((priority) => priority === value);
}
function invalid(field: string, message: string): never {
  throw new ApiError(400, 'Task validation failed.', [{ field, message }]);
}
export function validateInput(
  value: unknown,
  partial: false,
): Partial<TaskInput> & { title: string };
export function validateInput(value: unknown, partial: boolean): Partial<TaskInput>;
export function validateInput(value: unknown, partial: boolean): Partial<TaskInput> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ApiError(400, 'Expected a JSON object.');
  }
  const result: Partial<TaskInput> = {};
  const entries: [string, unknown][] = Object.entries(value);
  if (partial && entries.length === 0) throw new ApiError(400, 'Update must not be empty.');
  for (const [field, input] of entries) {
    switch (field) {
      case 'title': {
        if (typeof input !== 'string') invalid(field, 'Title must be a string.');
        const title = input.trim();
        if (title.length < 1 || title.length > 100)
          invalid(field, 'Title must be 1–100 characters.');
        result.title = title;
        break;
      }
      case 'description':
        if (typeof input !== 'string' || input.length > 500) {
          invalid(field, 'Description must be a string of at most 500 characters.');
        }
        result.description = input;
        break;
      case 'status':
        if (!isStatus(input)) invalid(field, 'Invalid status.');
        result.status = input;
        break;
      case 'priority':
        if (!isPriority(input)) invalid(field, 'Invalid priority.');
        result.priority = input;
        break;
      default:
        invalid(field, 'Unknown or immutable field.');
    }
  }
  if (!partial && result.title === undefined) invalid('title', 'Title is required.');
  return result;
}

export function parseFilter(query: Record<string, unknown>): TaskFilter {
  const filter: TaskFilter = {};
  for (const [key, value] of Object.entries(query)) {
    if (key === 'status' && isStatus(value)) filter.status = value;
    else if (key === 'search' && typeof value === 'string') filter.search = value.trim();
    else throw new ApiError(400, 'Invalid, repeated or unsupported query parameter.');
  }
  return filter;
}
export function validateId(id: string): string {
  // Accept syntactically valid UUIDs, including versions other than server-generated v4.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    throw new ApiError(400, 'Malformed task UUID.');
  }
  return id.toLowerCase();
}

export interface TaskRepository {
  list(): Task[];
  get(id: string): Task | undefined;
  save(task: Task): void;
  delete(id: string): void;
}
export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasks = new Map<string, Task>();
  list(): Task[] {
    return [...this.tasks.values()].map((task) => ({ ...task }));
  }
  get(id: string): Task | undefined {
    const task = this.tasks.get(id);
    return task ? { ...task } : undefined;
  }
  save(task: Task): void {
    this.tasks.set(task.id, { ...task });
  }
  delete(id: string): void {
    this.tasks.delete(id);
  }
}
export class TaskService {
  constructor(
    private readonly repository: TaskRepository,
    private readonly now: () => Date = () => new Date(),
    private readonly generateId: () => string = randomUUID,
  ) {}
  list(filter: TaskFilter = {}): Task[] {
    const search = filter.search?.toLowerCase() ?? '';
    return this.repository
      .list()
      .filter(
        (task) =>
          (!filter.status || task.status === filter.status) &&
          task.title.toLowerCase().includes(search),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  }
  get(id: string): Task {
    const task = this.repository.get(validateId(id));
    if (!task) throw new ApiError(404, 'Task not found.');
    return task;
  }
  create(body: unknown): Task {
    const input = validateInput(body, false);
    const timestamp = this.now().toISOString();
    const task: Task = {
      ...input,
      title: input.title,
      status: input.status ?? 'TODO',
      priority: input.priority ?? 'MEDIUM',
      id: this.generateId(),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.repository.save(task);
    return task;
  }
  update(id: string, body: unknown): Task {
    const existing = this.get(id);
    const input = validateInput(body, true);
    // Ensure an observable update even if two writes occur in the same millisecond.
    const updatedAt = new Date(
      Math.max(this.now().getTime(), Date.parse(existing.updatedAt) + 1),
    ).toISOString();
    const task = { ...existing, ...input, updatedAt };
    this.repository.save(task);
    return task;
  }
  delete(id: string): void {
    this.repository.delete(this.get(id).id);
  }
}
