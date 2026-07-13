'use client';

import { PRIORITIES, PRIORITY_LABELS, type Priority } from '@/lib/types';
import { defaultFilters, type FilterState, type SortKey } from '@/lib/utils';
import { priorityColor } from './Badges';

interface FilterBarProps {
  filters: FilterState;
  allTags: string[];
  onChange: (filters: FilterState) => void;
  showSort?: boolean;
}

const DEADLINE_OPTIONS: { value: FilterState['deadline']; label: string }[] = [
  { value: 'all', label: 'Все сроки' },
  { value: 'today', label: 'Сегодня' },
  { value: 'week', label: 'Ближайшая неделя' },
  { value: 'overdue', label: 'Просроченные' },
  { value: 'none', label: 'Без дедлайна' },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'manual', label: 'Вручную' },
  { value: 'deadline', label: 'По дедлайну' },
  { value: 'priority', label: 'По приоритету' },
  { value: 'createdAt', label: 'По дате создания' },
  { value: 'updatedAt', label: 'По изменению' },
];

export function FilterBar({ filters, allTags, onChange, showSort = true }: FilterBarProps) {
  const togglePriority = (p: Priority) => {
    const has = filters.priorities.includes(p);
    onChange({
      ...filters,
      priorities: has
        ? filters.priorities.filter((x) => x !== p)
        : [...filters.priorities, p],
    });
  };

  const toggleTag = (tag: string) => {
    const has = filters.tags.includes(tag);
    onChange({
      ...filters,
      tags: has ? filters.tags.filter((x) => x !== tag) : [...filters.tags, tag],
    });
  };

  const isDirty =
    filters.priorities.length > 0 ||
    filters.tags.length > 0 ||
    filters.deadline !== 'all' ||
    filters.overdueOnly ||
    filters.search.trim() !== '' ||
    filters.sort !== 'manual';

  return (
    <div className="filterbar">
      <div className="filterbar__group">
        <span className="filterbar__label">Приоритет</span>
        {PRIORITIES.map((p) => (
          <button
            key={p}
            type="button"
            className={`chip${filters.priorities.includes(p) ? ' chip--active' : ''}`}
            onClick={() => togglePriority(p)}
          >
            <span className="chip__dot" style={{ background: priorityColor(p) }} />
            {PRIORITY_LABELS[p]}
          </button>
        ))}
      </div>

      <button
        type="button"
        className={`chip${filters.overdueOnly ? ' chip--active' : ''}`}
        onClick={() => onChange({ ...filters, overdueOnly: !filters.overdueOnly })}
      >
        Только просроченные
      </button>

      <select
        className="select"
        value={filters.deadline}
        onChange={(e) =>
          onChange({ ...filters, deadline: e.target.value as FilterState['deadline'] })
        }
        aria-label="Фильтр по дедлайну"
      >
        {DEADLINE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      {showSort && (
        <select
          className="select"
          value={filters.sort}
          onChange={(e) => onChange({ ...filters, sort: e.target.value as SortKey })}
          aria-label="Сортировка"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              Сортировка: {o.label}
            </option>
          ))}
        </select>
      )}

      {allTags.length > 0 && (
        <div className="filterbar__group" style={{ flexWrap: 'wrap' }}>
          <span className="filterbar__label">Теги</span>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`chip${filters.tags.includes(tag) ? ' chip--active' : ''}`}
              onClick={() => toggleTag(tag)}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {isDirty && (
        <button
          type="button"
          className="filterbar__reset"
          onClick={() => onChange({ ...defaultFilters })}
        >
          Сбросить
        </button>
      )}
    </div>
  );
}
