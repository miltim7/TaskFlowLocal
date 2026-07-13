'use client';

import type { DragEvent } from 'react';
import type { Task } from '@/lib/types';
import { isOverdue } from '@/lib/utils';
import {
  ChecklistBadge,
  DeadlineBadge,
  PriorityDot,
  TagList,
  priorityColor,
} from './Badges';
import { IconCheck, IconEdit } from './icons';

interface TaskCardProps {
  task: Task;
  onOpen: (task: Task) => void;
  onToggleDone?: (task: Task) => void;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: (e: DragEvent<HTMLDivElement>, task: Task) => void;
  onDragEnd?: (e: DragEvent<HTMLDivElement>) => void;
  onDragOverCard?: (e: DragEvent<HTMLDivElement>, task: Task) => void;
}

export function TaskCard({
  task,
  onOpen,
  onToggleDone,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
  onDragOverCard,
}: TaskCardProps) {
  const overdue = isOverdue(task);

  return (
    <div
      className={`card${dragging ? ' card--dragging' : ''}${overdue ? ' card--overdue' : ''}`}
      draggable={draggable}
      onClick={() => onOpen(task)}
      onDragStart={draggable && onDragStart ? (e) => onDragStart(e, task) : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      onDragOver={draggable && onDragOverCard ? (e) => onDragOverCard(e, task) : undefined}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen(task);
      }}
    >
      <span className="card__prio-bar" style={{ background: priorityColor(task.priority) }} />
      <div className="card__top">
        {onToggleDone && (
          <button
            type="button"
            className={`checkcircle${task.status === 'done' ? ' checkcircle--done' : ''}`}
            title={task.status === 'done' ? 'Вернуть в работу' : 'Отметить выполненной'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleDone(task);
            }}
          >
            {task.status === 'done' && <IconCheck size={12} />}
          </button>
        )}
        <span className="card__title">{task.title}</span>
        <button
          type="button"
          className="card__quick-btn"
          title="Открыть"
          onClick={(e) => {
            e.stopPropagation();
            onOpen(task);
          }}
        >
          <IconEdit size={14} />
        </button>
      </div>

      <TagList tags={task.tags} />

      <div className="card__meta">
        <PriorityDot priority={task.priority} />
        <DeadlineBadge task={task} />
        <ChecklistBadge task={task} />
      </div>
    </div>
  );
}
