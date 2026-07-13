import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { mutate } from '@/lib/db';

export const dynamic = 'force-dynamic';

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');

interface Params { params: { id: string; attachmentId: string } }

// DELETE /api/tasks/:id/attachments/:attachmentId
export async function DELETE(_req: Request, { params }: Params) {
  try {
    const result = await mutate((db) => {
      const task = db.tasks.find((t) => t.id === params.id);
      if (!task) return { db, result: null as string | null };
      const idx = task.attachments?.findIndex((a) => a.id === params.attachmentId) ?? -1;
      if (idx === -1) return { db, result: null };
      const [removed] = task.attachments.splice(idx, 1);
      task.updatedAt = new Date().toISOString();
      return { db, result: removed.storedName };
    });

    if (result === null) {
      return NextResponse.json({ error: 'Вложение не найдено' }, { status: 404 });
    }

    // Удаляем файл с диска (безопасно: проверяем путь)
    const filePath = path.join(UPLOADS_DIR, result);
    if (filePath.startsWith(UPLOADS_DIR + path.sep) || filePath.startsWith(UPLOADS_DIR + '/')) {
      await fs.unlink(filePath).catch(() => undefined);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE attachment failed:', err);
    return NextResponse.json({ error: 'Не удалось удалить вложение' }, { status: 500 });
  }
}
