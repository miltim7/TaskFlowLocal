// Общие типы данных приложения

export const STATUSES = ['planned', 'todo', 'in_progress', 'done'] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ['low', 'medium', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export interface Attachment {
  id: string;
  originalName: string; // отображаемое имя
  storedName: string;   // UUID-based имя файла на диске
  mimeType: string;
  size: number;         // байты
  uploadedAt: string;   // ISO
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  createdAt: string; // ISO
  updatedAt: string; // ISO
  deadline: string | null; // ISO даты (YYYY-MM-DD) или null
  tags: string[];
  checklist: ChecklistItem[];
  notes: string;
  order: number; // пользовательский порядок внутри колонки
  archived: boolean;
  completedAt: string | null; // когда переведена в "Выполнено"
  attachments: Attachment[];
}

export interface DeletedTask extends Task {
  deletedAt: string;
}

export interface Database {
  tasks: Task[];
  deleted: DeletedTask[];
  version: number;
}

export const STATUS_LABELS: Record<Status, string> = {
  planned: 'В планах',
  todo: 'Нужно сделать',
  in_progress: 'В процессе',
  done: 'Выполнено',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
};

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  low: 0,
  medium: 1,
  high: 2,
};
