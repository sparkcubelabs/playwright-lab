import { describe, expect, it } from 'vitest';
import { statistics } from '../../apps/frontend/src/types.js';
import type { Task } from '../../apps/frontend/src/types.js';

const timestamp = '2026-01-01T00:00:00.000Z';
const tasks: readonly Task[] = [
  {
    id: '1',
    title: 'First',
    status: 'TODO',
    priority: 'LOW',
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: '2',
    title: 'Second',
    status: 'DONE',
    priority: 'HIGH',
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: '3',
    title: 'Third',
    status: 'IN_PROGRESS',
    priority: 'MEDIUM',
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  {
    id: '4',
    title: 'Fourth',
    status: 'DONE',
    priority: 'HIGH',
    createdAt: timestamp,
    updatedAt: timestamp,
  },
];

describe('TC-UNIT-FR010-01 filtered-list statistics', () => {
  it('counts total, every status and every priority', () => {
    expect(statistics(tasks)).toEqual({
      total: 4,
      byStatus: { TODO: 1, IN_PROGRESS: 1, DONE: 2 },
      byPriority: { LOW: 1, MEDIUM: 1, HIGH: 2 },
    });
  });

  it('counts only supplied filtered tasks', () => {
    expect(statistics(tasks.filter((task) => task.status === 'DONE'))).toEqual({
      total: 2,
      byStatus: { TODO: 0, IN_PROGRESS: 0, DONE: 2 },
      byPriority: { LOW: 0, MEDIUM: 0, HIGH: 2 },
    });
  });

  it('returns zero for all counters on empty input', () => {
    expect(statistics([])).toEqual({
      total: 0,
      byStatus: { TODO: 0, IN_PROGRESS: 0, DONE: 0 },
      byPriority: { LOW: 0, MEDIUM: 0, HIGH: 0 },
    });
  });
});
