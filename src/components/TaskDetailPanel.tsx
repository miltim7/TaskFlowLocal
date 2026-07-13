'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { formatDateTime } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { TagInput } from './TagInput';
import { Checklist } from './Checklist';
import { AttachmentSection } from './AttachmentSection';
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
    tags: [...task.tags],
    checklist: task.checklist.map((c) => ({ ...c })),
    notes: task.notes,
    archived: task.archived,
  };
}

function draftsEqual(a: Draft, b: Draft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

type SaveStatus = 'idle' | 'saving' | 'saved';

export function TaskDetailPanel({ task, allTags, onClose }: TaskDetailPanelProps) {
  const { updateTask, deleteTask } = useTasks();
  const toast = useToast();
  const confirm = useConfirm();

  const [draft, setDraft] = useState<Draft>(() => toDraft(task));
  const [attachments, setAttachments] = useState<Attachment[]>(() => task.attachments ?? []);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // Обновляем вложения при изменении задачи снаружи
  useEffect(() => {
    setAttachments(task.attachments ?? []);
  }, [task.id, task.attachments]);

  const isDirty = useMemo(
    () => !draftsEqual(draft, toDraft(task)),
    [draft, task],
  );

  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaveStatus('idle');
  }, []);

  const handleSave = useCallback(async () => {
    if (!draft.title.trim()) {
      toast.error('Название не может быть пустым');
      return;
    }
    setSaveStatus('saving');
    const result = await updateTask(task.id, draft);
    if (result) {
      setSaveStatus('saved');
      window.setTimeout(() => setSaveStatus((s) => (s === 'saved' ? 'idle' : s)), 2000);
    } else {
      setSaveStatus('idle');
    }
  }, [draft, task.id, updateTask, toast]);

  const handleClose = useCallback(async () => {
    if (isDirty) {
      const ok = await confirm({
        title: 'Закрыть без сохранения?',
        message: 'Все введённые изменения будут потеряны.',
        confirmLabel: 'Закрыть',
        cancelLabel: 'Остаться',
        danger: true,
      });
      if (!ok) return;
    }
    onClose();
  }, [isDirty, confirm, onClose]);

  // Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const el = document.activeElement as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
          el.blur();
          return;
        }
        void handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleClose]);

  // Ctrl/Cmd + S
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (isDirty) void handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave, isDirty]);

  const handleDelete = useCallback(async () => {
    const ok = await confirm({
      title: 'Удалить задачу?',
      message: `«${draft.title || 'Без названия'}» будет перемещена в корзину.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    onClose();
    await deleteTask(task.id);
  }, [confirm, deleteTask, draft.title, onClose, task.id]);

  const handleArchive = useCallback(async () => {
    const next = !task.archived;
    await updateTask(task.id, { archived: next });
    toast.success(next ? 'Задача в архиве' : 'Возвращена из архива');
  }, [task.id, task.archived, updateTask, toast]);

  const canArchive = task.status === 'done';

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
    <div className="view-modal" onMouseDown={() => void handleClose()}>
      <div
        className="edit-modal__card"
        role="dialog"
        aria-label="Редактирование задачи"
        onMouseDown={(e) => e.stopPropagation()}
      >

        {/* ── Шапка ── */}
        <header className="panel__header">
          <span
            className="column__status-dot"
            style={{ background: statusColor, width: 10, height: 10 }}
          />
          <select
            className="panel__status-select"
            value={draft.status}
            onChange={(e) => update({ status: e.target.value as Status })}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>

          {isDirty && saveStatus === 'idle' && (
            <span className="panel__dirty-badge">Изменено</span>
          )}

          <div className="panel__header-actions">
            <button
              type="button"
              className={`btn btn--sm${
                saveStatus === 'saved'
                  ? ' btn--save-saved'
                  : isDirty
                  ? ' btn--save-dirty'
                  : ''
              }`}
              disabled={(!isDirty && saveStatus !== 'saved') || saveStatus === 'saving'}
              onClick={() => void handleSave()}
              title="Сохранить изменения (Ctrl+S)"
            >
              {saveStatus === 'saving'
                ? 'Сохранение…'
                : saveStatus === 'saved'
                ? '✓ Сохранено'
                : 'Сохранить'}
            </button>

            {canArchive && (
              <button
                type="button"
                className="btn btn--ghost btn--icon"
                title={task.archived ? 'Вернуть из архива' : 'В архив'}
                onClick={() => void handleArchive()}
              >
                {task.archived ? <IconRestore size={16} /> : <IconArchive size={16} />}
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--icon btn--danger"
              title="Удалить"
              onClick={() => void handleDelete()}
            >
              <IconTrash size={16} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              title="Закрыть (Esc)"
              onClick={() => void handleClose()}
            >
              <IconClose size={18} />
            </button>
          </div>
        </header>

        {/* ── Тело ── */}
        <div className="panel__body">
          <div
            className="panel__title-wrap"
            onClick={(e) => {
              const ta = e.currentTarget.querySelector('textarea');
              ta?.focus();
              if (ta) { const l = ta.value.length; ta.setSelectionRange(l, l); }
            }}
          >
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
            />
          </div>

          <div className="field">
            <label className="field__label">Описание</label>
            <textarea
              className="textarea"
              value={draft.description}
              placeholder="Добавьте подробности…"
              onChange={(e) => update({ description: e.target.value })}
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
                    onClick={() => update({ priority: p as Priority })}
                  >
                    <span className="prio-dot" style={{ background: priorityColor(p as Priority) }} />
                    {PRIORITY_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="deadline-input-panel">Дедлайн</label>
              <input
                id="deadline-input-panel"
                type="date"
                className="input"
                value={draft.deadline ?? ''}
                onChange={(e) => update({ deadline: e.target.value || null })}
              />
            </div>
          </div>

          <div className="field">
            <label className="field__label">Теги</label>
            <TagInput
              tags={draft.tags}
              suggestions={allTags}
              onChange={(tags) => update({ tags })}
            />
          </div>

          <div className="field">
            <label className="field__label">Чек-лист</label>
            <Checklist
              items={draft.checklist}
              onChange={(items: ChecklistItem[]) => update({ checklist: items })}
            />
          </div>

          <div className="field">
            <label className="field__label">Заметки</label>
            <textarea
              className="textarea"
              value={draft.notes}
              placeholder="Личные заметки…"
              onChange={(e) => update({ notes: e.target.value })}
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
      </div>
    </div>
  );
}
