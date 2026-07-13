'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  type Attachment,
  type ChecklistItem,
  type Priority,
  type Status,
  type Task,
} from '@/lib/types';
import { AttachmentSection } from './AttachmentSection';
import { formatDateTime } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { TagInput } from './TagInput';
import { Checklist } from './Checklist';
import { priorityColor } from './Badges';
import { IconArchive, IconClose, IconRestore, IconTrash } from './icons';

interface TaskDetailPanelProps {
  task: Task;
  allTags: string[];
  onClose: () => void;
}

type Draft = Pick<
  Task,
  | 'title'
  | 'description'
  | 'status'
  | 'priority'
  | 'deadline'
  | 'tags'
  | 'checklist'
  | 'notes'
  | 'archived'
>;

function toDraft(task: Task): Draft {
  return {
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
    tags: task.tags,
    checklist: task.checklist,
    notes: task.notes,
    archived: task.archived,
  };
}

export function TaskDetailPanel({ task, allTags, onClose }: TaskDetailPanelProps) {
  const { updateTask, deleteTask } = useTasks();
  const toast = useToast();
  const confirm = useConfirm();

  const [draft, setDraft] = useState<Draft>(() => toDraft(task));
  const [attachments, setAttachments] = useState<Attachment[]>(() => task.attachments ?? []);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Partial<Draft>>({});
  const currentId = useRef(task.id);

  // При смене задачи сбрасываем черновик (сначала сохранив предыдущий)
  useEffect(() => {
    if (currentId.current !== task.id) {
      flush();
      currentId.current = task.id;
      setDraft(toDraft(task));
      setAttachments(task.attachments ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const patch = pending.current;
    pending.current = {};
    if (Object.keys(patch).length > 0) {
      void updateTask(currentId.current, patch).then((res) => {
        if (res) {
          setSaved(true);
          window.setTimeout(() => setSaved(false), 1500);
        }
      });
    }
  }, [updateTask]);

  const scheduleSave = useCallback(
    (patch: Partial<Draft>, immediate = false) => {
      pending.current = { ...pending.current, ...patch };
      if (timer.current) clearTimeout(timer.current);
      if (immediate) {
        flush();
      } else {
        timer.current = setTimeout(flush, 500);
      }
    },
    [flush],
  );

  // Сохраняем при размонтировании
  useEffect(() => {
    return () => flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = useCallback(
    (patch: Partial<Draft>, immediate = false) => {
      setDraft((d) => ({ ...d, ...patch }));
      scheduleSave(patch, immediate);
    },
    [scheduleSave],
  );

  const handleClose = useCallback(() => {
    flush();
    onClose();
  }, [flush, onClose]);

  // Esc для закрытия
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const el = document.activeElement as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
          el.blur();
          return;
        }
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const handleDelete = useCallback(async () => {
    const ok = await confirm({
      title: 'Удалить задачу?',
      message: `«${draft.title || 'Без названия'}» будет перемещена в корзину. Вы сможете восстановить её.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    onClose();
    await deleteTask(task.id);
  }, [confirm, deleteTask, draft.title, onClose, task.id]);

  const handleArchive = useCallback(() => {
    const next = !draft.archived;
    update({ archived: next }, true);
    toast.success(next ? 'Задача в архиве' : 'Возвращена из архива');
  }, [draft.archived, toast, update]);

  const canArchive = draft.status === 'done';

  const statusColor = useMemo(() => {
    const map: Record<Status, string> = {
      planned: '#8a8a94',
      todo: '#4f6bed',
      in_progress: '#e0902d',
      done: '#30a46c',
    };
    return map[draft.status];
  }, [draft.status]);

  return (
    <>
      <div className="overlay" onMouseDown={handleClose} />
      <aside className="panel" role="dialog" aria-label="Редактирование задачи">
        <header className="panel__header">
          <span
            className="column__status-dot"
            style={{ background: statusColor, width: 10, height: 10 }}
          />
          <select
            className="panel__status-select"
            value={draft.status}
            onChange={(e) => update({ status: e.target.value as Status }, true)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          {saved && (
            <span style={{ fontSize: 12, color: 'var(--success)', marginLeft: 6 }}>
              Сохранено
            </span>
          )}
          <div className="panel__header-actions">
            {canArchive && (
              <button
                type="button"
                className="btn btn--ghost btn--icon"
                title={draft.archived ? 'Вернуть из архива' : 'В архив'}
                onClick={handleArchive}
              >
                {draft.archived ? <IconRestore size={16} /> : <IconArchive size={16} />}
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--icon btn--danger"
              title="Удалить"
              onClick={handleDelete}
            >
              <IconTrash size={16} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              title="Закрыть (Esc)"
              onClick={handleClose}
            >
              <IconClose size={18} />
            </button>
          </div>
        </header>

        <div className="panel__body">
          {/* Название — обёртка делает поле визуально кликабельным */}
          <div className="panel__title-wrap" onClick={(e) => {
            const ta = e.currentTarget.querySelector('textarea');
            ta?.focus();
            // Ставим курсор в конец
            if (ta) { const l = ta.value.length; ta.setSelectionRange(l, l); }
          }}>
            <span className="panel__title-label">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
              Название
            </span>
            <textarea
              className="panel__title-input"
              rows={1}
              value={draft.title}
              placeholder="Введите название задачи…"
              aria-label="Название задачи"
              onChange={(e) => {
                update({ title: e.target.value });
                e.currentTarget.style.height = 'auto';
                e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
              }}
              onBlur={flush}
            />
          </div>

          <div className="field">
            <label className="field__label">Описание</label>
            <textarea
              className="textarea"
              value={draft.description}
              placeholder="Добавьте подробности…"
              onChange={(e) => update({ description: e.target.value })}
              onBlur={flush}
            />
          </div>

          <div className="field__row">
            <div className="field">
              <label className="field__label">Приоритет</label>
              <div className="segmented">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`segmented__opt${draft.priority === p ? ' segmented__opt--active' : ''}`}
                    onClick={() => update({ priority: p as Priority }, true)}
                  >
                    <span
                      className="prio-dot"
                      style={{ background: priorityColor(p as Priority) }}
                    />
                    {PRIORITY_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="deadline-input">
                Дедлайн
              </label>
              <input
                id="deadline-input"
                type="date"
                className="input"
                value={draft.deadline ?? ''}
                onChange={(e) => update({ deadline: e.target.value || null }, true)}
              />
            </div>
          </div>

          <div className="field">
            <label className="field__label">Теги</label>
            <TagInput
              tags={draft.tags}
              suggestions={allTags}
              onChange={(tags) => update({ tags }, true)}
            />
          </div>

          <div className="field">
            <label className="field__label">Чек-лист</label>
            <Checklist
              items={draft.checklist}
              onChange={(items: ChecklistItem[]) => update({ checklist: items }, true)}
            />
          </div>

          <div className="field">
            <label className="field__label">Заметки</label>
            <textarea
              className="textarea"
              value={draft.notes}
              placeholder="Личные заметки…"
              onChange={(e) => update({ notes: e.target.value })}
              onBlur={flush}
            />
          </div>

          <AttachmentSection
            taskId={task.id}
            attachments={attachments}
            onAttachmentAdded={(a) => setAttachments((prev) => [...prev, a])}
            onAttachmentRemoved={(id) => setAttachments((prev) => prev.filter((a) => a.id !== id))}
          />

          <div className="panel__meta">
            <span>Создано: {formatDateTime(task.createdAt)}</span>
            <span>Изменено: {formatDateTime(task.updatedAt)}</span>
            {task.completedAt && <span>Выполнено: {formatDateTime(task.completedAt)}</span>}
          </div>
        </div>
      </aside>
    </>
  );
}
