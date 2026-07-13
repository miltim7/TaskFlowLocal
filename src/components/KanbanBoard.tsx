'use client';

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { STATUSES, STATUS_LABELS, type Status, type Task } from '@/lib/types';
import { sortTasks, type SortKey } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { TaskCard } from './TaskCard';
import {
  IconChevronRight,
  IconEyeOff,
  IconPlus,
} from './icons';

const STATUS_COLOR: Record<Status, string> = {
  planned: '#8a8a94',
  todo: '#4f6bed',
  in_progress: '#e0902d',
  done: '#30a46c',
};

const COLLAPSE_KEY = 'taskflow.collapsedColumns';

interface KanbanBoardProps {
  tasks: Task[];
  sort: SortKey;
  onOpenTask: (task: Task) => void;
}

export function KanbanBoard({ tasks, sort, onOpenTask }: KanbanBoardProps) {
  const { reorder, createTask, updateTask } = useTasks();
  const [collapsed, setCollapsed] = useState<Set<Status>>(new Set());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ status: Status; index: number } | null>(null);
  const [quickAddFor, setQuickAddFor] = useState<Status | null>(null);
  const draggedTask = useRef<Task | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COLLAPSE_KEY);
      if (raw) setCollapsed(new Set(JSON.parse(raw) as Status[]));
    } catch {
      /* ignore */
    }
  }, []);

  const persistCollapsed = useCallback((next: Set<Status>) => {
    setCollapsed(new Set(next));
    try {
      localStorage.setItem(COLLAPSE_KEY, JSON.stringify(Array.from(next)));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleCollapse = useCallback(
    (status: Status) => {
      const next = new Set(collapsed);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      persistCollapsed(next);
    },
    [collapsed, persistCollapsed],
  );

  const byColumn = useCallback(
    (status: Status) => sortTasks(tasks.filter((t) => t.status === status && !t.archived), sort),
    [tasks, sort],
  );

  const handleDragStart = useCallback((e: DragEvent<HTMLDivElement>, task: Task) => {
    draggedTask.current = task;
    setDraggingId(task.id);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', task.id);
    } catch {
      /* ignore */
    }
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDropTarget(null);
    draggedTask.current = null;
  }, []);

  const handleCardDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>, task: Task) => {
      if (!draggedTask.current) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const after = e.clientY - rect.top > rect.height / 2;
      const column = byColumn(task.status).filter((t) => t.id !== draggingId);
      const idx = column.findIndex((t) => t.id === task.id);
      const insertIndex = idx + (after ? 1 : 0);
      setDropTarget({ status: task.status, index: insertIndex });
    },
    [byColumn, draggingId],
  );

  const handleColumnDragOver = useCallback(
    (e: DragEvent<HTMLDivElement>, status: Status) => {
      if (!draggedTask.current) return;
      e.preventDefault();
      // Если курсор над пустой зоной — вставляем в конец
      if (e.target === e.currentTarget) {
        const column = byColumn(status).filter((t) => t.id !== draggingId);
        setDropTarget({ status, index: column.length });
      }
    },
    [byColumn, draggingId],
  );

  const handleDrop = useCallback(
    async (e: DragEvent<HTMLDivElement>, status: Status) => {
      e.preventDefault();
      const task = draggedTask.current;
      if (!task) return;
      const target = dropTarget && dropTarget.status === status ? dropTarget : { status, index: byColumn(status).length };

      const destTasks = byColumn(status).filter((t) => t.id !== task.id);
      const clampedIndex = Math.max(0, Math.min(target.index, destTasks.length));
      destTasks.splice(clampedIndex, 0, { ...task, status });

      const updates: { id: string; status: Status; order: number }[] = destTasks.map((t, i) => ({
        id: t.id,
        status,
        order: i,
      }));

      // Если перемещение между колонками — переиндексируем исходную колонку
      if (task.status !== status) {
        const sourceTasks = byColumn(task.status).filter((t) => t.id !== task.id);
        sourceTasks.forEach((t, i) => {
          updates.push({ id: t.id, status: task.status, order: i });
        });
      }

      handleDragEnd();
      await reorder(updates);
    },
    [byColumn, dropTarget, handleDragEnd, reorder],
  );

  const handleToggleDone = useCallback(
    (task: Task) => {
      void updateTask(task.id, { status: task.status === 'done' ? 'todo' : 'done' });
    },
    [updateTask],
  );

  const handleQuickAdd = useCallback(
    async (status: Status, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      await createTask({ title: trimmed, status });
    },
    [createTask],
  );

  return (
    <div className="board">
      {STATUSES.map((status) => {
        const columnTasks = byColumn(status);
        const isCollapsed = collapsed.has(status);

        if (isCollapsed) {
          return (
            <div key={status} className="column column--collapsed">
              <div className="column__header" style={{ paddingBottom: 0 }}>
                <button
                  type="button"
                  className="column__icon-btn"
                  title="Развернуть"
                  onClick={() => toggleCollapse(status)}
                >
                  <IconChevronRight size={15} />
                </button>
              </div>
              <div className="column__collapsed-label" onClick={() => toggleCollapse(status)}>
                {STATUS_LABELS[status]} · {columnTasks.length}
              </div>
            </div>
          );
        }

        return (
          <div
            key={status}
            className={`column${dropTarget?.status === status && draggingId ? ' column--drag-over' : ''}`}
            onDragOver={(e) => handleColumnDragOver(e, status)}
            onDrop={(e) => handleDrop(e, status)}
          >
            <div className="column__header">
              <div className="column__title">
                <span
                  className="column__status-dot"
                  style={{ background: STATUS_COLOR[status] }}
                />
                {STATUS_LABELS[status]}
                <span className="column__count">{columnTasks.length}</span>
              </div>
              <div className="column__actions">
                <button
                  type="button"
                  className="column__icon-btn"
                  title="Добавить задачу"
                  onClick={() =>
                    setQuickAddFor((prev) => (prev === status ? null : status))
                  }
                >
                  <IconPlus size={15} />
                </button>
                <button
                  type="button"
                  className="column__icon-btn"
                  title="Свернуть колонку"
                  onClick={() => toggleCollapse(status)}
                >
                  <IconEyeOff size={15} />
                </button>
              </div>
            </div>

            {quickAddFor === status && (
              <QuickAdd
                onSubmit={(title) => handleQuickAdd(status, title)}
                onClose={() => setQuickAddFor(null)}
              />
            )}

            <div
              className="column__list"
              onDragOver={(e) => handleColumnDragOver(e, status)}
              onDrop={(e) => handleDrop(e, status)}
            >
              {columnTasks.length === 0 && quickAddFor !== status && (
                <div className="column__empty">Перетащите задачу сюда или добавьте новую</div>
              )}
              {columnTasks.map((task, index) => (
                <div key={task.id}>
                  {dropTarget?.status === status &&
                    dropTarget.index === index &&
                    draggingId &&
                    draggingId !== task.id && <DropLine />}
                  <TaskCard
                    task={task}
                    onOpen={onOpenTask}
                    onToggleDone={handleToggleDone}
                    draggable
                    dragging={draggingId === task.id}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onDragOverCard={handleCardDragOver}
                  />
                </div>
              ))}
              {dropTarget?.status === status &&
                dropTarget.index >= columnTasks.filter((t) => t.id !== draggingId).length &&
                draggingId && <DropLine />}
            </div>

            <button
              type="button"
              className="column__add"
              onClick={() => setQuickAddFor(status)}
            >
              <IconPlus size={14} /> Новая задача
            </button>
          </div>
        );
      })}
    </div>
  );
}

function DropLine() {
  return (
    <div
      style={{
        height: 2,
        background: 'var(--accent)',
        borderRadius: 2,
        margin: '2px 0',
      }}
    />
  );
}

function QuickAdd({
  onSubmit,
  onClose,
}: {
  onSubmit: (title: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const submit = () => {
    if (value.trim()) {
      onSubmit(value);
      setValue('');
      ref.current?.focus();
    }
  };

  return (
    <div className="column__quick">
      <textarea
        ref={ref}
        rows={2}
        value={value}
        placeholder="Название задачи…"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          } else if (e.key === 'Escape') {
            onClose();
          }
        }}
        onBlur={() => {
          if (!value.trim()) onClose();
        }}
      />
      <div className="column__quick-hint">
        Enter — добавить, Shift+Enter — перенос, Esc — закрыть
      </div>
    </div>
  );
}
