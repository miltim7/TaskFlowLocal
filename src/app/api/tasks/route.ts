import { NextResponse } from 'next/server';
import { getDatabase, mutate } from '@/lib/db';
import { buildNewTask, ValidationError } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// GET /api/tasks — вернуть все задачи и корзину
export async function GET() {
  try {
    const db = await getDatabase();
    return NextResponse.json({ tasks: db.tasks, deleted: db.deleted });
  } catch (err) {
    console.error('GET /api/tasks failed:', err);
    return NextResponse.json({ error: 'Не удалось прочитать данные' }, { status: 500 });
  }
}

// POST /api/tasks — создать задачу
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный JSON' }, { status: 400 });
  }

  try {
    const task = await mutate((db) => {
      const created = buildNewTask(body);
      // Помещаем в начало колонки: сдвигаем order остальных
      const sameColumn = db.tasks.filter(
        (t) => t.status === created.status && !t.archived,
      );
      created.order = 0;
      for (const t of sameColumn) t.order += 1;
      db.tasks.push(created);
      return { db, result: created };
    });
    return NextResponse.json(task, { status: 201 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('POST /api/tasks failed:', err);
    return NextResponse.json({ error: 'Не удалось сохранить задачу' }, { status: 500 });
  }
}
