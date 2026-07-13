import { NextResponse } from 'next/server';
import { mutate } from '@/lib/db';
import { parseReorderPayload, ValidationError } from '@/lib/validation';

export const dynamic = 'force-dynamic';

// POST /api/tasks/reorder — массовое изменение статуса/порядка (drag-and-drop)
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный JSON' }, { status: 400 });
  }

  try {
    const updates = parseReorderPayload(body);
    const result = await mutate((db) => {
      const map = new Map(db.tasks.map((t) => [t.id, t]));
      const now = new Date().toISOString();
      for (const u of updates) {
        const task = map.get(u.id);
        if (!task) continue;
        const statusChanged = task.status !== u.status;
        task.status = u.status;
        task.order = u.order;
        task.updatedAt = now;
        if (statusChanged) {
          if (u.status === 'done' && !task.completedAt) {
            task.completedAt = now;
          } else if (u.status !== 'done') {
            task.completedAt = null;
            task.archived = false;
          }
        }
      }
      return { db, result: db.tasks };
    });
    return NextResponse.json({ ok: true, tasks: result });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error('POST /api/tasks/reorder failed:', err);
    return NextResponse.json({ error: 'Не удалось изменить порядок' }, { status: 500 });
  }
}
