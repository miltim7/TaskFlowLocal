import { NextResponse } from 'next/server';
import { mutate } from '@/lib/db';
import { applyTaskUpdate, ValidationError } from '@/lib/validation';
import type { DeletedTask } from '@/lib/types';

export const dynamic = 'force-dynamic';

interface Params {
  params: { id: string };
}

// PUT /api/tasks/:id — обновить задачу
export async function PUT(request: Request, { params }: Params) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный JSON' }, { status: 400 });
  }

  try {
    const result = await mutate((db) => {
      const index = db.tasks.findIndex((t) => t.id === params.id);
      if (index === -1) {
        return { db, result: null };
      }
      const updated = applyTaskUpdate(db.tasks[index], body);
      db.tasks[index] = updated;
      return { db, result: updated };
    });

    if (!result) {
      return NextResponse.json({ error: 'Задача не найдена' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('PUT /api/tasks/:id failed:', err);
    return NextResponse.json({ error: 'Не удалось обновить задачу' }, { status: 500 });
  }
}

// DELETE /api/tasks/:id — мягкое удаление (в корзину)
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const ok = await mutate((db) => {
      const index = db.tasks.findIndex((t) => t.id === params.id);
      if (index === -1) return { db, result: false };
      const [task] = db.tasks.splice(index, 1);
      const deleted: DeletedTask = { ...task, deletedAt: new Date().toISOString() };
      db.deleted.unshift(deleted);
      // Ограничиваем корзину последними 50 элементами
      if (db.deleted.length > 50) db.deleted.length = 50;
      return { db, result: true };
    });

    if (!ok) {
      return NextResponse.json({ error: 'Задача не найдена' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/tasks/:id failed:', err);
    return NextResponse.json({ error: 'Не удалось удалить задачу' }, { status: 500 });
  }
}
