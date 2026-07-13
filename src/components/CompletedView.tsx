'use client';

import type { Task } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { useToast } from './ToastProvider';
import { TagList } from './Badges';
import { EmptyState } from './EmptyState';
import { IconArchive, IconCheckCircle, IconCheck } from './icons';

interface CompletedViewProps {
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}

export function CompletedView({ tasks, onOpenTask }: CompletedViewProps) {
  const { updateTask } = useTasks();
  const toast = useToast();

  const completed = tasks
    .filter((t) => t.status === 'done' && !t.archived)
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));

  if (completed.length === 0) {
    return (
      <div className="listview">
        <EmptyState
          full
          icon={<IconCheckCircle size={40} />}
          title="Пока ничего не выполнено"
          text="Выполненные задачи появятся здесь. Их можно отправить в архив."
        />
      </div>
    );
  }

  return (
    <div className="listview">
      <div className="list-section">
        <div className="list-section__head">
          <IconCheckCircle size={16} />
          <span className="list-section__title">Выполненные</span>
          <span className="viewtabs__count">{completed.length}</span>
        </div>
        <div className="list-rows">
          {completed.map((task) => (
            <div key={task.id} className="list-row" onClick={() => onOpenTask(task)}>
              <span className="checkcircle checkcircle--done list-row__check">
                <IconCheck size={12} />
              </span>
              <span className="list-row__title list-row__title--done">{task.title}</span>
              <div className="list-row__meta">
                <TagList tags={task.tags} />
                {task.completedAt && (
                  <span className="badge badge--deadline">{formatDateTime(task.completedAt)}</span>
                )}
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  title="В архив"
                  onClick={(e) => {
                    e.stopPropagation();
                    void updateTask(task.id, { archived: true });
                    toast.success('Задача отправлена в архив');
                  }}
                >
                  <IconArchive size={14} /> В архив
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
