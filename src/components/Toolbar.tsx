'use client';

import { forwardRef } from 'react';
import { useTheme } from './ThemeProvider';
import {
  IconArchive,
  IconBoard,
  IconCalendar,
  IconCheckCircle,
  IconList,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
} from './icons';

export type ViewKey = 'board' | 'list' | 'calendar' | 'completed' | 'archive';

const VIEWS: { key: ViewKey; label: string; icon: JSX.Element }[] = [
  { key: 'board', label: 'Доска', icon: <IconBoard size={15} /> },
  { key: 'list', label: 'Список', icon: <IconList size={15} /> },
  { key: 'calendar', label: 'Календарь', icon: <IconCalendar size={15} /> },
  { key: 'completed', label: 'Выполнено', icon: <IconCheckCircle size={15} /> },
  { key: 'archive', label: 'Архив', icon: <IconArchive size={15} /> },
];

interface ToolbarProps {
  search: string;
  onSearch: (value: string) => void;
  view: ViewKey;
  onViewChange: (view: ViewKey) => void;
  counts: Record<ViewKey, number>;
  onNewTask: () => void;
}

export const Toolbar = forwardRef<HTMLInputElement, ToolbarProps>(function Toolbar(
  { search, onSearch, view, onViewChange, counts, onNewTask },
  searchRef,
) {
  const { theme, toggle } = useTheme();

  return (
    <header className="toolbar">
      <div className="toolbar__brand">
        <span className="toolbar__brand-mark">
          <IconBoard size={13} />
        </span>
        <span>TaskFlow</span>
      </div>

      <div className="viewtabs" role="tablist">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            role="tab"
            aria-selected={view === v.key}
            className={`viewtabs__tab${view === v.key ? ' viewtabs__tab--active' : ''}`}
            onClick={() => onViewChange(v.key)}
          >
            {v.icon}
            <span>{v.label}</span>
            {counts[v.key] > 0 && <span className="viewtabs__count">{counts[v.key]}</span>}
          </button>
        ))}
      </div>

      <div className="toolbar__spacer" />

      <div className="toolbar__search">
        <IconSearch size={15} />
        <input
          ref={searchRef}
          type="text"
          value={search}
          placeholder="Поиск… ( / )"
          onChange={(e) => onSearch(e.target.value)}
          aria-label="Поиск задач"
        />
        {search && (
          <button
            type="button"
            className="toolbar__search-clear"
            onClick={() => onSearch('')}
            aria-label="Очистить поиск"
          >
            ×
          </button>
        )}
      </div>

      <button
        type="button"
        className="btn btn--icon"
        onClick={toggle}
        title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
        aria-label="Переключить тему"
      >
        {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
      </button>

      <button type="button" className="btn btn--primary" onClick={onNewTask} title="Новая задача (N)">
        <IconPlus size={16} />
        <span>Задача</span>
      </button>
    </header>
  );
});
