import assert from 'node:assert/strict';
import express, { type Response } from 'express';
import { test } from 'vitest';
import { handleError } from '../../apps/backend/src/app.js';
import { ApiError, InMemoryTaskRepository, TaskService } from '../../apps/backend/src/domain.js';

test('forward the original error once when headers have already been sent', () => {
  const response: Response = Object.create(express.response, {
    headersSent: { value: true },
    status: { value: () => assert.fail('Attempted a second response') },
  });
  const failure = new Error('interrupted response');
  const forwarded: unknown[] = [];
  handleError(failure, express.request, response, (error: unknown) => {
    forwarded.push(error);
  });
  assert.equal(forwarded.length, 1);
  assert.equal(forwarded[0], failure);
});

test('reject creation without title before generating an ID or writing a record', () => {
  const repository = new InMemoryTaskRepository();
  const service = new TaskService(repository, undefined, () => assert.fail('Unexpected ID'));
  assert.throws(
    () => service.create({ description: 'incomplete' }),
    (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 400);
      assert.deepEqual(error.errors, [{ field: 'title', message: 'Title is required.' }]);
      return true;
    },
  );
  assert.deepEqual(repository.list(), []);
});

test('a partial update can omit title without changing its normalized value', () => {
  const service = new TaskService(new InMemoryTaskRepository());
  const created = service.create({ title: '  Keep me  ' });
  service.update(created.id, { priority: 'HIGH' });
  const saved = service.get(created.id);
  assert.equal(saved.title, 'Keep me');
  assert.equal(saved.priority, 'HIGH');
});
