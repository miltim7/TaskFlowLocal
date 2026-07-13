'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Task } from '@/lib/types';
import {
  collectTags,
  defaultFilters,
  matchesFilters,
  type FilterState,
} from '@/lib/utils';
import { useTasks } from './TaskProvider';
import { Toolbar, type ViewKey } from './Toolbar';
import { FilterBar } from './FilterBar';
import { KanbanBoard } from './KanbanBoard';
import { ListView } from './ListView';
import { CalendarView } from './CalendarView';
import { CompletedView } from './CompletedView';
import { ArchiveView } from './ArchiveView';
import { TaskDetailPanel } from './TaskDetailPanel';
import { TaskViewModal } from './TaskViewModal';
import { EmptyState } from './EmptyState';

const UI_KEY = 'taskflow.ui';

export function AppShell() {
  const { tasks, deleted, loading, error, createTask, reload } = useTasks();
  const [view, setView] = useState<ViewKey>('board');
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [viewingId, setViewingId] = useState<string | null>(null);   // модалка просмотра
  const [editingId, setEditingId] = useState<string | null>(null);   // боковая панель редактирования
  const [hydrated, setHydrated] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Загрузка сохранённых настроек интерфейса
  useEffect(() => {
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { view?: ViewKey; filters?: Partial<FilterState> };
        if (parsed.view) setView(parsed.view);
        if (parsed.filters) {
          setFilters({ ...defaultFilters, ...parsed.filters, search: '' });
        }
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  // Сохранение настроек интерфейса (без поискового запроса)
  useEffect(() => {
    if (!hydrated) return;
    try {
      const { search: _search, ...rest } = filters;
      void _search;
      localStorage.setItem(UI_KEY, JSON.stringify({ view, filters: rest }));
    } catch {
      /* ignore */
    }
  }, [view, filters, hydrated]);

  const allTags = useMemo(() => collectTags(tasks), [tasks]);
  const viewingTask = useMemo(
    () => tasks.find((t) => t.id === viewingId) ?? null,
    [tasks, viewingId],
  );
  const editingTask = useMemo(
    () => tasks.find((t) => t.id === editingId) ?? null,
    [tasks, editingId],
  );

  const filteredTasks = useMemo(
    () => tasks.filter((t) => matchesFilters(t, filters)),
    [tasks, filters],
  );

  const counts = useMemo<Record<ViewKey, number>>(() => {
    const active = tasks.filter((t) => !t.archived);
    return {
      board: active.filter((t) => t.status !== 'done').length,
      list: active.length,
      calendar: tasks.filter((t) => t.deadline && !t.archived).length,
      completed: tasks.filter((t) => t.status === 'done' && !t.archived).length,
      archive: tasks.filter((t) => t.archived).length + deleted.length,
    };
  }, [tasks, deleted]);

  const handleNewTask = useCallback(async () => {
    const created = await createTask({ title: 'Новая задача', status: 'planned' });
    if (created) {
      if (view === 'calendar' || view === 'completed' || view === 'archive') {
        setView('board');
      }
      // Сразу открываем редактирование, чтобы можно было ввести название
      setViewingId(null);
      setEditingId(created.id);
    }
  }, [createTask, view]);

  const setSearch = useCallback((value: string) => {
    setFilters((f) => ({ ...f, search: value }));
  }, []);

  // Горячие клавиши
  useEffect(() => {
    const isTyping = () => {
      const el = document.activeElement as HTMLElement | null;
      return (
        !!el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      );
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '/') {
        if (isTyping()) return;
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (isTyping()) return;
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        void handleNewTask();
      } else if (e.key === 'Escape') {
        // Закрываем самый верхний слой
        if (editingId) { /* handled by panel itself */ return; }
        if (viewingId) { setViewingId(null); return; }
      } else if (e.key === '1') setView('board');
      else if (e.key === '2') setView('list');
      else if (e.key === '3') setView('calendar');
      else if (e.key === '4') setView('completed');
      else if (e.key === '5') setView('archive');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNewTask]);

  const openView = useCallback((task: Task) => {
    setViewingId(task.id);
    setEditingId(null);
  }, []);

  const openEdit = useCallback((task?: Task) => {
    if (task) setEditingId(task.id);
    setViewingId(null);
  }, []);

  const closeView = useCallback(() => setViewingId(null), []);
  const closeEdit = useCallback(() => setEditingId(null), []); 

  const showFilterBar = view === 'board' || view === 'list';

  return (
    <div className="app">
      <Toolbar
        ref={searchRef}
        search={filters.search}
        onSearch={setSearch}
        view={view}
        onViewChange={setView}
        counts={counts}
        onNewTask={handleNewTask}
      />

      {showFilterBar && (
        <FilterBar
          filters={filters}
          allTags={allTags}
          onChange={setFilters}
          showSort={view === 'board' || view === 'list'}
        />
      )}

      <main className="app__main">
        {loading ? (
          <div className="loading-center">
            <div className="spinner" />
          </div>
        ) : error ? (
          <EmptyState
            full
            title="Не удалось загрузить данные"
            text={error}
            action={
              <button type="button" className="btn btn--primary" onClick={() => void reload()}>
                Повторить
              </button>
            }
          />
        ) : view === 'board' ? (
          <KanbanBoard tasks={filteredTasks} sort={filters.sort} onOpenTask={openView} />
        ) : view === 'list' ? (
          <ListView tasks={filteredTasks} sort={filters.sort} onOpenTask={openView} />
        ) : view === 'calendar' ? (
          <CalendarView tasks={tasks} onOpenTask={openView} />
        ) : view === 'completed' ? (
          <CompletedView tasks={tasks} onOpenTask={openView} />
        ) : (
          <ArchiveView tasks={tasks} onOpenTask={openView} />
        )}
      </main>

      {/* Модалка просмотра — открывается при клике на карточку */}
      {viewingTask && !editingTask && (
        <TaskViewModal
          task={viewingTask}
          onClose={closeView}
          onEdit={() => openEdit(viewingTask)}
        />
      )}

      {/* Боковая панель редактирования */}
      {editingTask && (
        <TaskDetailPanel task={editingTask} allTags={allTags} onClose={closeEdit} />
      )}
    </div>
  );
}
