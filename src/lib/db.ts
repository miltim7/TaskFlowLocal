import { promises as fs } from 'fs';
import path from 'path';
import type { Database } from './types';
import { createSeedDatabase } from './seed';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'tasks.json');
const TMP_FILE = path.join(DATA_DIR, 'tasks.json.tmp');
const BAK_FILE = path.join(DATA_DIR, 'tasks.json.bak');

/**
 * Простой мьютекс на промисах: сериализует все операции записи, чтобы
 * несколько быстрых изменений не повредили JSON-файл.
 */
let queue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  // Не даём отклонённому промису обрушить очередь
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

function isValidDatabase(value: unknown): value is Database {
  if (typeof value !== 'object' || value === null) return false;
  const db = value as Record<string, unknown>;
  return Array.isArray(db.tasks) && Array.isArray(db.deleted);
}

/** Добавляет поля, появившиеся после создания файла (обратная совместимость). */
function migrateDatabase(db: Database): Database {
  for (const t of db.tasks) {
    if (!t.attachments) t.attachments = [];
  }
  for (const t of db.deleted) {
    if (!t.attachments) t.attachments = [];
  }
  return db;
}

async function readRaw(): Promise<Database | null> {
  try {
    const content = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(content);
    if (!isValidDatabase(parsed)) return null;
    return migrateDatabase({
      tasks: parsed.tasks,
      deleted: parsed.deleted,
      version: typeof parsed.version === 'number' ? parsed.version : 1,
    });
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ENOENT') return null; // файла ещё нет
    throw err;
  }
}

/** Атомарная запись: пишем во временный файл, затем переименовываем. */
async function writeRaw(db: Database): Promise<void> {
  await ensureDataDir();
  const json = JSON.stringify(db, null, 2);
  await fs.writeFile(TMP_FILE, json, 'utf8');
  // Бэкап предыдущей версии (если есть), затем атомарная замена
  try {
    await fs.copyFile(DATA_FILE, BAK_FILE);
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code !== 'ENOENT') {
      // Не критично для записи, но логируем
      console.warn('Не удалось создать резервную копию tasks.json:', e.message);
    }
  }
  await fs.rename(TMP_FILE, DATA_FILE);
}

/** Пытается восстановить БД из повреждённого состояния через бэкап. */
async function recoverOrSeed(): Promise<Database> {
  try {
    const content = await fs.readFile(BAK_FILE, 'utf8');
    const parsed = JSON.parse(content);
    if (isValidDatabase(parsed)) {
      console.warn('Основной файл повреждён — восстановлено из резервной копии.');
      const db = migrateDatabase({
        tasks: parsed.tasks,
        deleted: parsed.deleted,
        version: typeof parsed.version === 'number' ? parsed.version : 1,
      });
      await writeRaw(db);
      return db;
    }
  } catch {
    /* бэкапа нет — создаём seed */
  }
  const seed = createSeedDatabase();
  await writeRaw(seed);
  return seed;
}

/** Возвращает БД, при необходимости создавая её из seed-данных. */
export async function getDatabase(): Promise<Database> {
  return withLock(async () => {
    let db = await readRaw();
    if (!db) {
      // Либо файла нет, либо он повреждён
      try {
        await fs.access(DATA_FILE);
        // Файл есть, но невалидный → пробуем восстановить
        db = await recoverOrSeed();
      } catch {
        // Файла нет → создаём seed
        db = createSeedDatabase();
        await writeRaw(db);
      }
    }
    return db;
  });
}

/**
 * Выполняет транзакционное изменение БД под мьютексом.
 * mutator получает текущую БД и возвращает { db, result }.
 */
export async function mutate<T>(
  mutator: (db: Database) => { db: Database; result: T } | Promise<{ db: Database; result: T }>,
): Promise<T> {
  return withLock(async () => {
    let db = await readRaw();
    if (!db) {
      db = createSeedDatabase();
    }
    const { db: nextDb, result } = await mutator(db);
    await writeRaw(nextDb);
    return result;
  });
}
