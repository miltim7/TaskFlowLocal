'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { DeletedTask, Status, Task } from '@/lib/types';
import { api } from '@/lib/client';
import { useToast } from './ToastProvider';

interface TaskStore {
  tasks: Task[];
  deleted: DeletedTask[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  createTask: (input: Partial<Task>) => Promise<Task | null>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<Task | null>;
  deleteTask: (id: string) => Promise<void>;
  restoreTask: (id: string, silent?: boolean) => Promise<void>;
  reorder: (updates: { id: string; status: Status; order: number }[]) => Promise<void>;
}

const TaskContext = createContext<TaskStore | null>(null);

export function TaskProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [deleted, setDeleted] = useState<DeletedTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.list();
      setTasks(data.tasks);
      setDeleted(data.deleted);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось загрузить данные';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createTask = useCallback(
    async (input: Partial<Task>): Promise<Task | null> => {
      try {
        const created = await api.create(input);
        // Сервер сдвигает order в колонке — перезагружаем эту часть локально
        setTasks((prev) => {
          const shifted = prev.map((t) =>
            t.status === created.status && !t.archived ? { ...t, order: t.order + 1 } : t,
          );
          return [...shifted, created];
        });
        toast.success('Задача создана');
        return created;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Ошибка создания');
        return null;
      }
    },
    [toast],
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>): Promise<Task | null> => {
      const previous = tasks;
      // Оптимистичное обновление
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
      );
      try {
        const updated = await api.update(id, patch);
        setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
        return updated;
      } catch (err) {
        setTasks(previous); // откат
        toast.error(err instanceof Error ? err.message : 'Ошибка сохранения');
        return null;
      }
    },
    [tasks, toast],
  );

  const restoreTask = useCallback(
    async (id: string, silent = false): Promise<void> => {
      try {
        const restored = await api.restore(id);
        setDeleted((prev) => prev.filter((t) => t.id !== id));
        setTasks((prev) => {
          const shifted = prev.map((t) =>
            t.status === restored.status && !t.archived ? { ...t, order: t.order + 1 } : t,
          );
          return [...shifted, restored];
        });
        if (!silent) toast.success('Задача восстановлена');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Ошибка восстановления');
      }
    },
    [toast],
  );

  const deleteTask = useCallback(
    async (id: string): Promise<void> => {
      const previous = tasks;
      const target = tasks.find((t) => t.id === id);
      setTasks((prev) => prev.filter((t) => t.id !== id));
      try {
        await api.remove(id);
        setDeleted((prev) => [
          { ...(target as Task), deletedAt: new Date().toISOString() },
          ...prev,
        ]);
        toast.success('Задача удалена', {
          label: 'Восстановить',
          onClick: () => void restoreTask(id, false),
        });
      } catch (err) {
        setTasks(previous);
        toast.error(err instanceof Error ? err.message : 'Ошибка удаления');
      }
    },
    [tasks, toast, restoreTask],
  );

  const reorder = useCallback(
    async (updates: { id: string; status: Status; order: number }[]): Promise<void> => {
      const previous = tasks;
      const now = new Date().toISOString();
      const map = new Map(updates.map((u) => [u.id, u]));
      setTasks((prev) =>
        prev.map((t) => {
          const u = map.get(t.id);
          if (!u) return t;
          const statusChanged = t.status !== u.status;
          return {
            ...t,
            status: u.status,
            order: u.order,
            updatedAt: now,
            completedAt:
              statusChanged && u.status === 'done'
                ? t.completedAt ?? now
                : u.status !== 'done'
                ? null
                : t.completedAt,
            archived: statusChanged && u.status !== 'done' ? false : t.archived,
          };
        }),
      );
      try {
        await api.reorder(updates);
      } catch (err) {
        setTasks(previous);
        toast.error(err instanceof Error ? err.message : 'Ошибка перемещения');
      }
    },
    [tasks, toast],
  );

  const value = useMemo<TaskStore>(
    () => ({
      tasks,
      deleted,
      loading,
      error,
      reload,
      createTask,
      updateTask,
      deleteTask,
      restoreTask,
      reorder,
    }),
    [tasks, deleted, loading, error, reload, createTask, updateTask, deleteTask, restoreTask, reorder],
  );

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTasks(): TaskStore {
  const ctx = useContext(TaskContext);
  if (!ctx) throw new Error('useTasks должен использоваться внутри TaskProvider');
  return ctx;
}
