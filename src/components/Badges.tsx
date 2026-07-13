import { PRIORITY_LABELS, type Priority, type Task } from '@/lib/types';
import { checklistProgress, formatRelativeDeadline, isDueToday, isOverdue } from '@/lib/utils';
import { IconCheck } from './icons';

const PRIO_COLOR: Record<Priority, string> = {
  low: 'var(--prio-low)',
  medium: 'var(--prio-medium)',
  high: 'var(--prio-high)',
};

export function PriorityDot({ priority }: { priority: Priority }) {
  return (
    <span
      className="prio-dot"
      style={{ background: PRIO_COLOR[priority] }}
      title={`Приоритет: ${PRIORITY_LABELS[priority]}`}
    />
  );
}

export function priorityColor(priority: Priority): string {
  return PRIO_COLOR[priority];
}

export function DeadlineBadge({ task }: { task: Task }) {
  if (!task.deadline) return null;
  const overdue = isOverdue(task);
  const today = isDueToday(task) && task.status !== 'done';
  const cls = overdue ? 'badge--overdue' : today ? 'badge--today' : 'badge--deadline';
  return <span className={`badge ${cls}`}>{formatRelativeDeadline(task.deadline)}</span>;
}

export function ChecklistBadge({ task }: { task: Task }) {
  const { done, total } = checklistProgress(task);
  if (total === 0) return null;
  return (
    <span className="badge badge--checklist" title="Прогресс чек-листа">
      <IconCheck size={11} />
      {done}/{total}
    </span>
  );
}

export function TagList({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <div className="card__tags">
      {tags.map((t) => (
        <span key={t} className="tag">
          #{t}
        </span>
      ))}
    </div>
  );
}
