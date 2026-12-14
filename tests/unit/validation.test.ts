import { describe, expect, it } from 'vitest';
import { ApiError, parseFilter, validateId, validateInput } from '../../apps/backend/src/domain.js';

describe('Task input validation', () => {
  it('TC-UNIT-FR008-01 rejects whitespace-only title', () => {
    expect(() => validateInput({ title: ' \t\n ' }, false)).toThrow(ApiError);
  });

  it.each([1, 100])('TC-UNIT-FR008-02 accepts trimmed title length %i', (length) => {
    const title = 'a'.repeat(length);
    expect(validateInput({ title: ` ${title} ` }, false)).toEqual({ title });
  });

  it.each([0, 101])('TC-UNIT-FR008-02 rejects trimmed title length %i', (length) => {
    expect(() => validateInput({ title: 'a'.repeat(length) }, false)).toThrow(ApiError);
  });

  it.each([0, 500])('TC-UNIT-FR008-03 accepts description length %i', (length) => {
    const description = ' '.repeat(length);
    expect(validateInput({ title: 'Task', description }, false)).toEqual({
      title: 'Task',
      description,
    });
  });

  it('TC-UNIT-FR008-03 rejects description length 501', () => {
    expect(() => validateInput({ title: 'Task', description: 'a'.repeat(501) }, false)).toThrow(
      ApiError,
    );
  });

  it.each(
    [
      null,
      [],
      'Task',
      123,
      {},
      { title: null },
      { title: 1 },
      { title: 'Task', description: null },
      { title: 'Task', status: 'INVALID' },
      { title: 'Task', priority: 'INVALID' },
      { title: 'Task', id: 'immutable' },
      { title: 'Task', unexpected: true },
    ].map((body) => ({ body })),
  )('rejects invalid create input %#', ({ body }) => {
    expect(() => validateInput(body, false)).toThrow(ApiError);
  });

  it('preserves partial update semantics without inserting defaults', () => {
    expect(validateInput({ description: '' }, true)).toEqual({ description: '' });
    expect(validateInput({ status: 'DONE' }, true)).toEqual({ status: 'DONE' });
    expect(() => validateInput({}, true)).toThrow(ApiError);
  });
});

describe('Query and identifier validation', () => {
  it('normalizes search and accepts an allowed status', () => {
    expect(parseFilter({ search: '  Test  ', status: 'TODO' })).toEqual({
      search: 'Test',
      status: 'TODO',
    });
    expect(parseFilter({})).toEqual({});
  });

  it.each([{ status: 'INVALID' }, { search: ['a', 'b'] }, { page: '1' }])(
    'rejects invalid query %#',
    (query) => {
      expect(() => parseFilter(query)).toThrow(ApiError);
    },
  );

  it('normalizes canonical UUID case and rejects malformed IDs', () => {
    const id = 'AAAAAAAA-0000-4000-8000-000000000001';
    expect(validateId(id)).toBe(id.toLowerCase());
    expect(() => validateId('not-a-uuid')).toThrow(ApiError);
  });
});
