import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { mutate } from '@/lib/db';
import type { Attachment } from '@/lib/types';

export const dynamic = 'force-dynamic';
// Отключаем встроенный body-parser Next.js для multipart/form-data
export const runtime = 'nodejs';

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');
const MAX_SIZE = 20 * 1024 * 1024; // 20 МБ

// Разрешённые MIME-типы вложений
const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'application/pdf',
  'text/plain',
]);

// Допустимые расширения по MIME
const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
};

function cryptoId(): string {
  try {
    const g = globalThis as unknown as { crypto?: { randomUUID?: () => string } };
    if (g.crypto?.randomUUID) return g.crypto.randomUUID();
  } catch { /* ignore */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

interface Params { params: { id: string } }

// POST /api/tasks/:id/attachments — загрузить файл
export async function POST(request: Request, { params }: Params) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Ошибка разбора формы' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Поле "file" обязательно' }, { status: 400 });
  }

  if (!ALLOWED_MIMES.has(file.type)) {
    return NextResponse.json({ error: `Тип файла ${file.type} не поддерживается` }, { status: 415 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: `Файл превышает лимит ${MAX_SIZE / 1024 / 1024} МБ` }, { status: 413 });
  }

  const ext = MIME_EXT[file.type] ?? 'bin';
  const id = cryptoId();
  const storedName = `${id}.${ext}`;
  const storedPath = path.join(UPLOADS_DIR, storedName);

  // Строгая проверка: итоговый путь должен быть внутри UPLOADS_DIR
  if (!storedPath.startsWith(UPLOADS_DIR + path.sep) && storedPath !== UPLOADS_DIR) {
    return NextResponse.json({ error: 'Недопустимое имя файла' }, { status: 400 });
  }

  // Читаем в буфер и записываем на диск
  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    await fs.writeFile(storedPath, buffer);
  } catch (err) {
    console.error('Ошибка записи файла:', err);
    return NextResponse.json({ error: 'Не удалось сохранить файл' }, { status: 500 });
  }

  const attachment: Attachment = {
    id,
    originalName: file.name.slice(0, 255),
    storedName,
    mimeType: file.type,
    size: file.size,
    uploadedAt: new Date().toISOString(),
  };

  try {
    const result = await mutate((db) => {
      const task = db.tasks.find((t) => t.id === params.id);
      if (!task) return { db, result: null };
      if (!task.attachments) task.attachments = [];
      task.attachments.push(attachment);
      task.updatedAt = new Date().toISOString();
      return { db, result: attachment };
    });

    if (!result) {
      // Задача не найдена — удаляем загруженный файл
      await fs.unlink(storedPath).catch(() => undefined);
      return NextResponse.json({ error: 'Задача не найдена' }, { status: 404 });
    }
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    await fs.unlink(storedPath).catch(() => undefined);
    console.error('Ошибка сохранения в БД:', err);
    return NextResponse.json({ error: 'Не удалось обновить задачу' }, { status: 500 });
  }
}
