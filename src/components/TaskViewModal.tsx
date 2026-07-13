'use client';

import { useCallback, useEffect } from 'react';
import {
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  type Status,
  type Task,
} from '@/lib/types';
import {
  checklistProgress,
  formatDateTime,
  formatRelativeDeadline,
  isOverdue,
  isDueToday,
} from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { useConfirm } from './ConfirmProvider';
import { priorityColor } from './Badges';
import {
  IconArchive,
  IconCheck,
  IconClose,
  IconEdit,
  IconRestore,
  IconTrash,
} from './icons';

const STATUS_COLOR: Record<Status, string> = {
  planned: '#8a8a94',
  todo: '#4f6bed',
  in_progress: '#e0902d',
  done: '#30a46c',
};

interface TaskViewModalProps {
  task: Task;
  onClose: () => void;
  onEdit: () => void;
}

export function TaskViewModal({ task, onClose, onEdit }: TaskViewModalProps) {
  const { updateTask, deleteTask } = useTasks();
  const confirm = useConfirm();

  /* Закрытие по Esc */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleStatusChange = useCallback(
    (status: Status) => {
      void updateTask(task.id, { status });
    },
    [task.id, updateTask],
  );

  const handleChecklistToggle = useCallback(
    (itemId: string) => {
      const updated = task.checklist.map((c) =>
        c.id === itemId ? { ...c, done: !c.done } : c,
      );
      void updateTask(task.id, { checklist: updated });
    },
    [task, updateTask],
  );

  const handleDelete = useCallback(async () => {
    const ok = await confirm({
      title: 'Удалить задачу?',
      message: `«${task.title}» будет перемещена в корзину.`,
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!ok) return;
    onClose();
    await deleteTask(task.id);
  }, [confirm, deleteTask, onClose, task.id, task.title]);

  const handleArchive = useCallback(() => {
    const next = !task.archived;
    void updateTask(task.id, { archived: next });
  }, [task.id, task.archived, updateTask]);

  const { done: clDone, total: clTotal } = checklistProgress(task);
  const clPct = clTotal ? Math.round((clDone / clTotal) * 100) : 0;
  const overdue = isOverdue(task);
  const today = isDueToday(task) && task.status !== 'done';

  return (
    <>
      <div className="view-modal" onMouseDown={onClose}>
        <div
          className="view-modal__card"
          role="dialog"
          aria-modal="true"
          aria-label={task.title}
          onMouseDown={(e) => e.stopPropagation()}
        >
          {/* ── Шапка ── */}
          <header className="view-modal__header">
            <span
              className="column__status-dot"
              style={{ background: STATUS_COLOR[task.status], width: 10, height: 10, flexShrink: 0 }}
            />
            <select
              className="view-modal__status-select"
              value={task.status}
              onChange={(e) => handleStatusChange(e.target.value as Status)}
              title="Изменить статус"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>

            <div className="view-modal__header-actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={(e) => { e.stopPropagation(); onEdit(); }}
                title="Редактировать"
              >
                <IconEdit size={14} />
                Редактировать
              </button>

              {task.status === 'done' && (
                <button
                  type="button"
                  className="btn btn--ghost btn--icon"
                  title={task.archived ? 'Вернуть из архива' : 'В архив'}
                  onClick={handleArchive}
                >
                  {task.archived ? <IconRestore size={16} /> : <IconArchive size={16} />}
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
                onClick={onClose}
              >
                <IconClose size={18} />
              </button>
            </div>
          </header>

          {/* ── Тело ── */}
          <div className="view-modal__body">
            {/* Название */}
            <h2 className="view-modal__title">{task.title || '(без названия)'}</h2>

            {/* Метаданные: приоритет + дедлайн */}
            <div className="view-modal__meta-row">
              <span className="prio-badge">
                <span
                  className="prio-dot"
                  style={{ background: priorityColor(task.priority) }}
                />
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}>Приоритет:</span>
                {PRIORITY_LABELS[task.priority]}
              </span>

              {task.deadline && (
                <span
                  className={`badge${overdue ? ' badge--overdue' : today ? ' badge--today' : ' badge--deadline'}`}
                >
                  {formatRelativeDeadline(task.deadline)}
                </span>
              )}

              {task.tags.map((t) => (
                <span key={t} className="tag">#{t}</span>
              ))}
            </div>

            {/* Описание */}
            {task.description.trim() && (
              <div className="view-modal__section">
                <div className="view-modal__section-label">Описание</div>
                <div className="view-modal__text-block">{task.description}</div>
              </div>
            )}

            {/* Чек-лист */}
            {task.checklist.length > 0 && (
              <div className="view-modal__section">
                <div className="view-modal__section-label">
                  Чек-лист · {clDone}/{clTotal}
                </div>
                <div className="checklist__progress">
                  <div className="checklist__progress-bar" style={{ width: `${clPct}%` }} />
                </div>
                <div className="view-modal__checklist">
                  {task.checklist.map((item) => (
                    <div
                      key={item.id}
                      className="view-modal__checklist-item"
                      onClick={() => handleChecklistToggle(item.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && handleChecklistToggle(item.id)}
                      aria-label={item.done ? 'Снять отметку' : 'Отметить выполненным'}
                    >
                      <span className={`checkcircle${item.done ? ' checkcircle--done' : ''}`}>
                        {item.done && <IconCheck size={12} />}
                      </span>
                      <span
                        className={`view-modal__checklist-text${item.done ? ' view-modal__checklist-text--done' : ''}`}
                      >
                        {item.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Заметки */}
            {task.notes.trim() && (
              <div className="view-modal__section">
                <div className="view-modal__section-label">Заметки</div>
                <div className="view-modal__text-block">{task.notes}</div>
              </div>
            )}

            {/* Вложения */}
            {task.attachments?.length > 0 && (
              <div className="view-modal__section">
                <div className="view-modal__section-label">
                  Вложения · {task.attachments.length}
                </div>
                <div className="attachments-grid">
                  {task.attachments.map((a) => {
                    const isImg = a.mimeType.startsWith('image/');
                    return isImg ? (
                      <a
                        key={a.id}
                        href={`/api/files/${a.storedName}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="attachment-thumb"
                        title={a.originalName}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/files/${a.storedName}`} alt={a.originalName} loading="lazy" />
                      </a>
                    ) : (
                      <a
                        key={a.id}
                        href={`/api/files/${a.storedName}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="attachment-file"
                        title={a.originalName}
                      >
                        <span className="attachment-file__icon">📄</span>
                        <span className="attachment-file__name">{a.originalName}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Временны́е метки */}
            <div className="view-modal__meta-footer">
              <span>Создано: {formatDateTime(task.createdAt)}</span>
              <span>Изменено: {formatDateTime(task.updatedAt)}</span>
              {task.completedAt && <span>Выполнено: {formatDateTime(task.completedAt)}</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
