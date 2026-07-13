'use client';

import { STATUSES, STATUS_LABELS, type Status, type Task } from '@/lib/types';
import { sortTasks, type SortKey } from '@/lib/utils';
import { useTasks } from './TaskProvider';
import {
  ChecklistBadge,
  DeadlineBadge,
  PriorityDot,
  TagList,
} from './Badges';
import { EmptyState } from './EmptyState';
import { IconCheck } from './icons';

const STATUS_COLOR: Record<Status, string> = {
  planned: '#8a8a94',
  todo: '#4f6bed',
  in_progress: '#e0902d',
  done: '#30a46c',
};

interface ListViewProps {
  tasks: Task[];
  sort: SortKey;
  onOpenTask: (task: Task) => void;
}

export function ListView({ tasks, sort, onOpenTask }: ListViewProps) {
  const { updateTask } = useTasks();
  const active = tasks.filter((t) => !t.archived);

  if (active.length === 0) {
    return (
      <div className="listview">
        <EmptyState
          full
          title="Задач нет"
          text="Измените фильтры или создайте новую задачу клавишей N."
        />
      </div>
    );
  }

  return (
    <div className="listview">
      {STATUSES.map((status) => {
        const rows = sortTasks(active.filter((t) => t.status === status), sort);
        if (rows.length === 0) return null;
        return (
          <section key={status} className="list-section">
            <div className="list-section__head">
              <span className="column__status-dot" style={{ background: STATUS_COLOR[status] }} />
              <span className="list-section__title">{STATUS_LABELS[status]}</span>
              <span className="viewtabs__count">{rows.length}</span>
            </div>
            <div className="list-rows">
              {rows.map((task) => (
                <div key={task.id} className="list-row" onClick={() => onOpenTask(task)}>
                  <button
                    type="button"
                    className={`checkcircle list-row__check${task.status === 'done' ? ' checkcircle--done' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      void updateTask(task.id, {
                        status: task.status === 'done' ? 'todo' : 'done',
                      });
                    }}
                    aria-label="Переключить выполнение"
                  >
                    {task.status === 'done' && <IconCheck size={12} />}
                  </button>
                  <span
                    className={`list-row__title${task.status === 'done' ? ' list-row__title--done' : ''}`}
                  >
                    {task.title}
                  </span>
                  <div className="list-row__meta">
                    <TagList tags={task.tags} />
                    <PriorityDot priority={task.priority} />
                    <DeadlineBadge task={task} />
                    <ChecklistBadge task={task} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
