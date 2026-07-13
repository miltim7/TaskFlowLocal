import type { Database, Task } from './types';

function daysFromNow(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function iso(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

let seq = 0;
function seedTask(partial: Partial<Task> & Pick<Task, 'title' | 'status'>): Task {
  const now = iso(0);
  seq += 1;
  return {
    id: `seed-${seq}`,
    title: partial.title,
    description: partial.description ?? '',
    status: partial.status,
    priority: partial.priority ?? 'medium',
    createdAt: partial.createdAt ?? iso(seq),
    updatedAt: partial.updatedAt ?? now,
    deadline: partial.deadline ?? null,
    tags: partial.tags ?? [],
    checklist: partial.checklist ?? [],
    notes: partial.notes ?? '',
    order: partial.order ?? seq,
    archived: partial.archived ?? false,
    completedAt: partial.completedAt ?? (partial.status === 'done' ? now : null),
    attachments: partial.attachments ?? [],
  };
}

export function createSeedDatabase(): Database {
  const tasks: Task[] = [
    seedTask({
      title: 'Добро пожаловать в TaskFlow 👋',
      status: 'planned',
      priority: 'medium',
      order: 0,
      description:
        'Это локальный таск-менеджер. Все данные хранятся в файле data/tasks.json.\n\nПопробуй перетащить эту карточку в другую колонку или открой её кликом для полного редактирования.',
      tags: ['гайд'],
      checklist: [
        { id: 'c1', text: 'Создать первую задачу (клавиша N)', done: false },
        { id: 'c2', text: 'Перетащить карточку между колонками', done: false },
        { id: 'c3', text: 'Открыть поиск (клавиша /)', done: false },
      ],
      notes: 'Горячие клавиши: N — новая задача, / — поиск, Esc — закрыть.',
    }),
    seedTask({
      title: 'Спланировать неделю',
      status: 'planned',
      priority: 'low',
      order: 1,
      deadline: daysFromNow(3),
      tags: ['планирование'],
    }),
    seedTask({
      title: 'Подготовить презентацию проекта',
      status: 'todo',
      priority: 'high',
      order: 0,
      deadline: daysFromNow(1),
      tags: ['работа', 'важное'],
      description: 'Собрать ключевые слайды и цифры за квартал.',
      checklist: [
        { id: 'p1', text: 'Титульный слайд', done: true },
        { id: 'p2', text: 'Метрики', done: false },
        { id: 'p3', text: 'Выводы', done: false },
      ],
    }),
    seedTask({
      title: 'Ответить на письма',
      status: 'todo',
      priority: 'medium',
      order: 1,
      deadline: daysFromNow(-1),
      tags: ['работа'],
    }),
    seedTask({
      title: 'Рефакторинг модуля авторизации',
      status: 'in_progress',
      priority: 'high',
      order: 0,
      tags: ['код'],
      description: 'Вынести логику в отдельный сервис и покрыть тестами.',
    }),
    seedTask({
      title: 'Прочитать статью про архитектуру',
      status: 'in_progress',
      priority: 'low',
      order: 1,
      tags: ['обучение'],
    }),
    seedTask({
      title: 'Настроить локальное окружение',
      status: 'done',
      priority: 'medium',
      order: 0,
      completedAt: iso(1),
      tags: ['код'],
    }),
    seedTask({
      title: 'Купить продукты',
      status: 'done',
      priority: 'low',
      order: 1,
      completedAt: iso(2),
      tags: ['личное'],
      archived: true,
    }),
  ];

  return { tasks, deleted: [], version: 1 };
}
