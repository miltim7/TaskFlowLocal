import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const UPLOADS_DIR = path.join(process.cwd(), 'data', 'uploads');

// Допустимый формат имени файла: UUID (hex + дефисы) + расширение из безопасных символов
const SAFE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,10}$/;
// Также поддерживаем имена сгенерированные без crypto.randomUUID (Date.now-based)
const SAFE_NAME_ALT = /^[0-9a-z]+-[0-9a-z]+\.[a-z0-9]{1,10}$/;

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
  txt: 'text/plain; charset=utf-8',
};

interface Params { params: { filename: string } }

// GET /api/files/:filename — отдать сохранённый файл
export async function GET(_req: Request, { params }: Params) {
  const { filename } = params;

  // Защита от path traversal и неизвестных форматов
  if (!SAFE_NAME.test(filename) && !SAFE_NAME_ALT.test(filename)) {
    return NextResponse.json({ error: 'Недопустимое имя файла' }, { status: 400 });
  }

  const filePath = path.join(UPLOADS_DIR, filename);
  // Дополнительная проверка: файл строго внутри UPLOADS_DIR
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    return NextResponse.json({ error: 'Доступ запрещён' }, { status: 403 });
  }

  let data: Buffer;
  try {
    data = await fs.readFile(filePath);
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ENOENT') return NextResponse.json({ error: 'Файл не найден' }, { status: 404 });
    return NextResponse.json({ error: 'Ошибка чтения' }, { status: 500 });
  }

  const ext = filename.split('.').pop() ?? '';
  const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';

  return new NextResponse(data, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'private, max-age=86400',
      'Content-Length': String(data.byteLength),
    },
  });
}
