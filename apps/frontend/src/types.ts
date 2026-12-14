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
export function statistics(tasks: readonly Task[]) {
  const byStatus: Record<Status, number> = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  const byPriority: Record<Priority, number> = { LOW: 0, MEDIUM: 0, HIGH: 0 };
  for (const task of tasks) {
    byStatus[task.status]++;
    byPriority[task.priority]++;
  }
  return { total: tasks.length, byStatus, byPriority };
}
