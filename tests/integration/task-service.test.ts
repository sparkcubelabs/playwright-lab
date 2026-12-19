import { describe, expect, it } from 'vitest';
import { ApiError, InMemoryTaskRepository, TaskService } from '../../apps/backend/src/domain.js';

function setup() {
  let time = Date.parse('2026-01-01T00:00:00.000Z');
  let sequence = 0;
  const repository = new InMemoryTaskRepository();
  const service = new TaskService(
    repository,
    () => new Date(time),
    () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
  );
  return {
    service,
    repository,
    advance: (milliseconds: number) => {
      time += milliseconds;
    },
  };
}

describe('TaskService with in-memory persistence', () => {
  it('TC-INT-FR005-03 advances updatedAt on status change with controlled time', () => {
    const { service, advance } = setup();
    const task = service.create({ title: 'Task' });
    advance(1000);
    const updated = service.update(task.id, { status: 'IN_PROGRESS' });
    expect(updated.updatedAt).toBe('2026-01-01T00:00:01.000Z');
    expect(updated.createdAt).toBe(task.createdAt);
    expect(service.get(task.id)).toEqual(updated);
    expect(updated.status).toBe('IN_PROGRESS');
  });

  it('applies defaults, preserves omitted fields and clears description explicitly', () => {
    const { service } = setup();
    const task = service.create({ title: '  Task  ', description: ' original ' });
    expect(task).toMatchObject({ title: 'Task', status: 'TODO', priority: 'MEDIUM' });
    const updated = service.update(task.id, { description: '' });
    expect(updated).toEqual({ ...task, description: '', updatedAt: '2026-01-01T00:00:00.001Z' });
    expect(service.get(task.id)).toEqual(updated);
  });

  it('rejects invalid updates atomically and invalid creation without insertion', () => {
    const { service } = setup();
    const task = service.create({ title: 'Original' });
    expect(() => service.update(task.id, { title: 'Changed', priority: 'INVALID' })).toThrow(
      ApiError,
    );
    expect(() => service.create({ title: '' })).toThrow(ApiError);
    expect(service.list()).toEqual([task]);
  });

  it('combines filters, sorts by time then ID, and returns exact matches', () => {
    const { service, advance } = setup();
    const first = service.create({ title: 'Alpha one' });
    const second = service.create({ title: 'Alpha two' });
    advance(1000);
    const newest = service.create({ title: 'Alpha newest' });
    service.create({ title: 'Alpha done', status: 'DONE' });
    service.create({ title: 'Beta' });
    expect(service.list({ search: 'ALPHA', status: 'TODO' })).toEqual([newest, first, second]);
    expect(service.list({ search: 'missing' })).toEqual([]);
  });

  it('deletes only the requested task and reports missing records', () => {
    const { service } = setup();
    const first = service.create({ title: 'First' });
    const second = service.create({ title: 'Second' });
    service.delete(first.id);
    expect(service.list()).toEqual([second]);
    expect(() => service.get(first.id)).toThrow('Task not found.');
    expect(() => service.delete(first.id)).toThrow('Task not found.');
  });

  it('does not share state between repository instances or expose stored references', () => {
    const { service, repository } = setup();
    const created = service.create({ title: 'Original' });
    const original = { ...created };
    created.title = 'Changed outside repository';
    const read = service.get(created.id);
    read.title = 'Changed after read';
    const listed = repository.list();
    const first = listed[0];
    if (!first) throw new Error('Expected seeded task');
    first.title = 'Changed after list';
    expect(service.list()).toEqual([original]);
    expect(setup().service.list()).toEqual([]);
  });
});

describe('Task lifecycle boundaries', () => {
  it.each(['LOW', 'MEDIUM', 'HIGH'])(
    'persists explicit %s priority across a title-only edit',
    (priority) => {
      const { service } = setup();
      const task = service.create({ title: 'Release', priority });
      expect(task.priority).toBe(priority);
      service.update(task.id, { title: 'Updated' });
      expect(service.get(task.id)).toMatchObject({ title: 'Updated', priority });
    },
  );

  it('keeps successive timestamps monotonic when the clock moves backwards', () => {
    const { service, advance } = setup();
    const task = service.create({ title: 'Clock' });
    advance(-3000);
    const first = service.update(task.id, { priority: 'HIGH' });
    const second = service.update(task.id, { status: 'DONE' });
    expect(first.updatedAt).toBe('2026-01-01T00:00:00.001Z');
    expect(second.updatedAt).toBe('2026-01-01T00:00:00.002Z');
    expect(second.createdAt).toBe(task.createdAt);
  });

  it('generates distinct v4 identifiers and accepts mixed-case lookup and deletion', () => {
    const service = new TaskService(new InMemoryTaskRepository());
    const first = service.create({ title: 'Repeated' });
    const second = service.create({ title: 'Repeated' });
    expect(first.id).toMatch(
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    );
    expect(second.id).not.toBe(first.id);
    expect(service.get(first.id.toUpperCase())).toEqual(first);
    service.delete(first.id.toUpperCase());
    expect(service.list()).toEqual([second]);
  });

  it('preserves creation order when an older task is edited most recently', () => {
    const { service, advance } = setup();
    const older = service.create({ title: 'First' });
    advance(1000);
    const newer = service.create({ title: 'Second' });
    advance(1000);
    const edited = service.update(older.id, { title: 'Edited' });
    expect(service.list()).toEqual([newer, edited]);
  });
});
