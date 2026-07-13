import { PRIORITY_WEIGHT, type Priority, type Task } from './types';

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isOverdue(task: Task): boolean {
  if (!task.deadline || task.status === 'done') return false;
  const today = startOfDay(new Date());
  const deadline = startOfDay(new Date(task.deadline + 'T00:00:00'));
  return deadline < today;
}

export function isDueToday(task: Task): boolean {
  if (!task.deadline) return false;
  return task.deadline === todayISODate();
}

export function daysUntil(dateISO: string): number {
  const today = startOfDay(new Date());
  const target = startOfDay(new Date(dateISO + 'T00:00:00'));
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function formatDate(dateISO: string | null): string {
  if (!dateISO) return '';
  const d = new Date(dateISO.length > 10 ? dateISO : dateISO + 'T00:00:00');
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
}

export function formatDateTime(dateISO: string): string {
  const d = new Date(dateISO);
  return d.toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDeadline(dateISO: string): string {
  const diff = daysUntil(dateISO);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === -1) return 'Вчера';
  if (diff < 0) return `${Math.abs(diff)} дн. назад`;
  if (diff < 7) return `Через ${diff} дн.`;
  return formatDate(dateISO);
}

export type SortKey = 'manual' | 'createdAt' | 'deadline' | 'priority' | 'updatedAt';

export interface FilterState {
  search: string;
  priorities: Priority[];
  tags: string[];
  deadline: 'all' | 'today' | 'week' | 'overdue' | 'none';
  overdueOnly: boolean;
  sort: SortKey;
}

export const defaultFilters: FilterState = {
  search: '',
  priorities: [],
  tags: [],
  deadline: 'all',
  overdueOnly: false,
  sort: 'manual',
};

export function matchesFilters(task: Task, f: FilterState): boolean {
  if (f.search.trim()) {
    const q = f.search.trim().toLowerCase();
    const haystack = `${task.title} ${task.description} ${task.notes} ${task.tags.join(' ')}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  if (f.priorities.length && !f.priorities.includes(task.priority)) return false;
  if (f.tags.length && !f.tags.every((t) => task.tags.includes(t))) return false;
  if (f.overdueOnly && !isOverdue(task)) return false;

  switch (f.deadline) {
    case 'today':
      if (!isDueToday(task)) return false;
      break;
    case 'week': {
      if (!task.deadline) return false;
      const diff = daysUntil(task.deadline);
      if (diff < 0 || diff > 7) return false;
      break;
    }
    case 'overdue':
      if (!isOverdue(task)) return false;
      break;
    case 'none':
      if (task.deadline) return false;
      break;
    default:
      break;
  }
  return true;
}

export function sortTasks(tasks: Task[], sort: SortKey): Task[] {
  const arr = [...tasks];
  switch (sort) {
    case 'createdAt':
      arr.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
    case 'updatedAt':
      arr.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      break;
    case 'deadline':
      arr.sort((a, b) => {
        if (!a.deadline && !b.deadline) return a.order - b.order;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return a.deadline.localeCompare(b.deadline);
      });
      break;
    case 'priority':
      arr.sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] || a.order - b.order);
      break;
    case 'manual':
    default:
      arr.sort((a, b) => a.order - b.order);
      break;
  }
  return arr;
}

export function checklistProgress(task: Task): { done: number; total: number } {
  const total = task.checklist.length;
  const done = task.checklist.filter((c) => c.done).length;
  return { done, total };
}

export function collectTags(tasks: Task[]): string[] {
  const set = new Set<string>();
  for (const t of tasks) for (const tag of t.tags) set.add(tag);
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
}
