import {
  PRIORITIES,
  STATUSES,
  type ChecklistItem,
  type Priority,
  type Status,
  type Task,
} from './types';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, max = 20000): string {
  if (typeof value !== 'string') return '';
  return value.slice(0, max);
}

function asStatus(value: unknown, fallback: Status): Status {
  return STATUSES.includes(value as Status) ? (value as Status) : fallback;
}

function asPriority(value: unknown, fallback: Priority): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : fallback;
}

function asDeadline(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return null;
  // Ожидаем YYYY-MM-DD
  const match = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!match) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return value;
}

function asTags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().slice(0, 40);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= 30) break;
  }
  return result;
}

function asChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  const result: ChecklistItem[] = [];
  for (const raw of value) {
    if (!isPlainObject(raw)) continue;
    const text = asString(raw.text, 500).trim();
    if (!text && !raw.id) continue;
    result.push({
      id: typeof raw.id === 'string' ? raw.id : cryptoId(),
      text,
      done: Boolean(raw.done),
    });
    if (result.length >= 200) break;
  }
  return result;
}

export function cryptoId(): string {
  // Совместимо с Node и браузером
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const g = globalThis as unknown as { crypto?: { randomUUID?: () => string } };
    if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  } catch {
    /* ignore */
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Валидация тела запроса на создание задачи. Возвращает готовую задачу. */
export function buildNewTask(body: unknown): Task {
  if (!isPlainObject(body)) {
    throw new ValidationError('Некорректное тело запроса');
  }
  const title = asString(body.title, 300).trim();
  if (!title) {
    throw new ValidationError('Название задачи обязательно');
  }
  const now = new Date().toISOString();
  const status = asStatus(body.status, 'planned');
  return {
    id: cryptoId(),
    title,
    description: asString(body.description),
    status,
    priority: asPriority(body.priority, 'medium'),
    createdAt: now,
    updatedAt: now,
    deadline: asDeadline(body.deadline),
    tags: asTags(body.tags),
    checklist: asChecklist(body.checklist),
    notes: asString(body.notes),
    order: typeof body.order === 'number' && Number.isFinite(body.order) ? body.order : 0,
    archived: Boolean(body.archived),
    completedAt: status === 'done' ? now : null,
    attachments: [],
  };
}

/** Применяет частичное обновление к существующей задаче с валидацией. */
export function applyTaskUpdate(existing: Task, body: unknown): Task {
  if (!isPlainObject(body)) {
    throw new ValidationError('Некорректное тело запроса');
  }
  const next: Task = { ...existing };

  if ('title' in body) {
    const title = asString(body.title, 300).trim();
    if (!title) throw new ValidationError('Название задачи не может быть пустым');
    next.title = title;
  }
  if ('description' in body) next.description = asString(body.description);
  if ('status' in body) next.status = asStatus(body.status, existing.status);
  if ('priority' in body) next.priority = asPriority(body.priority, existing.priority);
  if ('deadline' in body) next.deadline = asDeadline(body.deadline);
  if ('tags' in body) next.tags = asTags(body.tags);
  if ('checklist' in body) next.checklist = asChecklist(body.checklist);
  if ('notes' in body) next.notes = asString(body.notes);
  if ('archived' in body) next.archived = Boolean(body.archived);
  if ('order' in body && typeof body.order === 'number' && Number.isFinite(body.order)) {
    next.order = body.order;
  }

  // Управление completedAt в зависимости от статуса
  if (next.status === 'done' && existing.status !== 'done') {
    next.completedAt = new Date().toISOString();
  } else if (next.status !== 'done') {
    next.completedAt = null;
    next.archived = false;
  }

  next.updatedAt = new Date().toISOString();
  return next;
}

export interface ReorderUpdate {
  id: string;
  status: Status;
  order: number;
}

export function parseReorderPayload(body: unknown): ReorderUpdate[] {
  if (!isPlainObject(body) || !Array.isArray(body.updates)) {
    throw new ValidationError('Ожидается массив updates');
  }
  const result: ReorderUpdate[] = [];
  for (const raw of body.updates) {
    if (!isPlainObject(raw)) continue;
    if (typeof raw.id !== 'string') continue;
    if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) continue;
    result.push({
      id: raw.id,
      status: asStatus(raw.status, 'planned'),
      order: raw.order,
    });
  }
  return result;
}
