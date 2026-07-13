'use client';

import type { Task } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { TagList } from './Badges';
import { EmptyState } from './EmptyState';
import { IconArchive, IconRestore, IconTrash } from './icons';

interface ArchiveViewProps {
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}

export function ArchiveView({ tasks, onOpenTask }: ArchiveViewProps) {
  const { deleted, updateTask, deleteTask, restoreTask } = useTasks();
  const toast = useToast();
  const confirm = useConfirm();

  const archived = tasks
    .filter((t) => t.archived)
    .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));

  if (archived.length === 0 && deleted.length === 0) {
    return (
      <div className="listview">
        <EmptyState
          full
          icon={<IconArchive size={40} />}
          title="Архив пуст"
          text="Сюда попадают выполненные задачи, отправленные в архив, и удалённые задачи."
        />
      </div>
    );
  }

  return (
    <div className="listview">
      {archived.length > 0 && (
        <section className="list-section">
          <div className="list-section__head">
            <IconArchive size={16} />
            <span className="list-section__title">Архив</span>
            <span className="viewtabs__count">{archived.length}</span>
          </div>
          <div className="list-rows">
            {archived.map((task) => (
              <div key={task.id} className="list-row" onClick={() => onOpenTask(task)}>
                <span className="list-row__title list-row__title--done">{task.title}</span>
                <div className="list-row__meta">
                  <TagList tags={task.tags} />
                  {task.completedAt && (
                    <span className="badge badge--deadline">{formatDateTime(task.completedAt)}</span>
                  )}
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    title="Вернуть из архива"
                    onClick={(e) => {
                      e.stopPropagation();
                      void updateTask(task.id, { archived: false });
                      toast.success('Возвращена из архива');
                    }}
                  >
                    <IconRestore size={14} /> Вернуть
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {deleted.length > 0 && (
        <section className="list-section">
          <div className="list-section__head">
            <IconTrash size={16} />
            <span className="list-section__title">Корзина</span>
            <span className="viewtabs__count">{deleted.length}</span>
          </div>
          <div className="list-rows">
            {deleted.map((task) => (
              <div key={task.id} className="list-row" style={{ cursor: 'default' }}>
                <span className="list-row__title" style={{ color: 'var(--text-muted)' }}>
                  {task.title}
                </span>
                <div className="list-row__meta">
                  <span className="badge badge--deadline">
                    Удалено {formatDateTime(task.deletedAt)}
                  </span>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    onClick={() => void restoreTask(task.id)}
                  >
                    <IconRestore size={14} /> Восстановить
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {archived.length > 0 && (
        <div style={{ padding: '4px 4px 20px' }}>
          <button
            type="button"
            className="btn btn--sm btn--danger"
            onClick={async () => {
              const ok = await confirm({
                title: 'Очистить архив?',
                message: `Все ${archived.length} задач из архива будут перемещены в корзину.`,
                confirmLabel: 'Очистить',
                danger: true,
              });
              if (!ok) return;
              for (const task of archived) {
                // eslint-disable-next-line no-await-in-loop
                await deleteTask(task.id);
              }
            }}
          >
            <IconTrash size={14} /> Очистить архив
          </button>
        </div>
      )}
    </div>
  );
}
