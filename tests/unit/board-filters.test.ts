import assert from 'node:assert/strict';
import { test } from 'vitest';
import { boardQuery, readFilters } from '../../apps/frontend/src/board/filters.js';
const empty = { search: '', status: '' };
test('switch removes previous filters from URL', () => assert.equal(boardQuery(2), '?project=2'));
test('fallback project cannot inherit another project search', () =>
  assert.deepEqual(readFilters('?project=2&q=orchid&status=approved', 1), empty));
test('invalid status cannot hide all results', () =>
  assert.deepEqual(readFilters('?project=1&status=unknown', 1), empty));
test('accept a search link with no project', () =>
  assert.deepEqual(readFilters('?q=orchid', 1), { ...empty, search: 'orchid' }));
for (const status of ['blocked', 'readyForReview', 'approved', '']) {
  test('reload preserves search and status ' + (status || 'all'), () => {
    const search = 'Orchid & Grüße + #1?%';
    assert.deepEqual(readFilters(boardQuery(1, search, status), 1), { search, status });
  });
}
