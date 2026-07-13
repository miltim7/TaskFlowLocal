'use client';

import { useMemo, useState } from 'react';
import type { Task } from '@/lib/types';
import { isOverdue } from '@/lib/utils';
import { EmptyState } from './EmptyState';
import { IconCalendar, IconChevronLeft, IconChevronRight } from './icons';

interface CalendarViewProps {
  tasks: Task[];
  onOpenTask: (task: Task) => void;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarView({ tasks, onOpenTask }: CalendarViewProps) {
  const today = new Date();
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const byDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      if (!t.deadline || t.archived) continue;
      const list = map.get(t.deadline) ?? [];
      list.push(t);
      map.set(t.deadline, list);
    }
    return map;
  }, [tasks]);

  const withDeadline = useMemo(
    () => tasks.filter((t) => t.deadline && !t.archived).length,
    [tasks],
  );

  // Строим сетку: начинаем с понедельника недели, содержащей 1-е число
  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Пн = 0
    const start = new Date(year, month, 1 - startOffset);
    const result: Date[] = [];
    for (let i = 0; i < 42; i += 1) {
      result.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
    }
    return result;
  }, [cursor]);

  const todayKey = dateKey(today);

  return (
    <div className="calendar">
      <div className="calendar__head">
        <button
          type="button"
          className="btn btn--icon"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
          aria-label="Предыдущий месяц"
        >
          <IconChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="btn btn--icon"
          onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
          aria-label="Следующий месяц"
        >
          <IconChevronRight size={16} />
        </button>
        <div className="calendar__title">
          {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
        </div>
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}
        >
          Сегодня
        </button>
      </div>

      {withDeadline === 0 ? (
        <EmptyState
          full
          icon={<IconCalendar size={40} />}
          title="Нет задач с дедлайнами"
          text="Добавьте дедлайн к задаче, и она появится в календаре."
        />
      ) : (
        <div className="calendar__grid">
          {WEEKDAYS.map((w) => (
            <div key={w} className="calendar__weekday">
              {w}
            </div>
          ))}
          {cells.map((date) => {
            const key = dateKey(date);
            const outside = date.getMonth() !== cursor.getMonth();
            const events = byDate.get(key) ?? [];
            return (
              <div
                key={key}
                className={`calendar__cell${outside ? ' calendar__cell--outside' : ''}${
                  key === todayKey ? ' calendar__cell--today' : ''
                }`}
              >
                <span className="calendar__daynum">{date.getDate()}</span>
                {events.slice(0, 3).map((task) => {
                  const cls =
                    task.status === 'done'
                      ? ' calendar__event--done'
                      : isOverdue(task)
                      ? ' calendar__event--overdue'
                      : '';
                  return (
                    <div
                      key={task.id}
                      className={`calendar__event${cls}`}
                      title={task.title}
                      onClick={() => onOpenTask(task)}
                    >
                      {task.title}
                    </div>
                  );
                })}
                {events.length > 3 && (
                  <div className="calendar__more">+{events.length - 3} ещё</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
