import type { DeletedTask, Task } from './types';

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Ошибка ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export interface TasksResponse {
  tasks: Task[];
  deleted: DeletedTask[];
}

export const api = {
  async list(): Promise<TasksResponse> {
    const res = await fetch('/api/tasks', { cache: 'no-store' });
    return handle<TasksResponse>(res);
  },

  async create(input: Partial<Task>): Promise<Task> {
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return handle<Task>(res);
  },

  async update(id: string, patch: Partial<Task>): Promise<Task> {
    const res = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    return handle<Task>(res);
  },

  async remove(id: string): Promise<void> {
    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    await handle<{ ok: boolean }>(res);
  },

  async restore(id: string): Promise<Task> {
    const res = await fetch(`/api/tasks/${id}/restore`, { method: 'POST' });
    return handle<Task>(res);
  },

  async reorder(
    updates: { id: string; status: Task['status']; order: number }[],
  ): Promise<void> {
    const res = await fetch('/api/tasks/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    });
    await handle<{ ok: boolean }>(res);
  },
};
