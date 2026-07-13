import { NextResponse } from 'next/server';
import { mutate } from '@/lib/db';
import type { Task } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface Params {
  params: { id: string };
}

// POST /api/tasks/:id/restore — восстановить из корзины
export async function POST(_request: Request, { params }: Params) {
  try {
    const restored = await mutate((db) => {
      const index = db.deleted.findIndex((t) => t.id === params.id);
      if (index === -1) return { db, result: null as Task | null };
      const [deleted] = db.deleted.splice(index, 1);
      const { deletedAt: _deletedAt, ...rest } = deleted;
      void _deletedAt;
      const task: Task = { ...rest, updatedAt: new Date().toISOString() };
      // Ставим в начало своей колонки
      const sameColumn = db.tasks.filter((t) => t.status === task.status && !t.archived);
      task.order = 0;
      for (const t of sameColumn) t.order += 1;
      db.tasks.push(task);
      return { db, result: task };
    });

    if (!restored) {
      return NextResponse.json({ error: 'Задача не найдена в корзине' }, { status: 404 });
    }
    return NextResponse.json(restored);
  } catch (err) {
    console.error('POST /api/tasks/:id/restore failed:', err);
    return NextResponse.json({ error: 'Не удалось восстановить задачу' }, { status: 500 });
  }
}
