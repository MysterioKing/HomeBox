import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { HttpError, invalid } from './http.ts';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

// Проверка сигнатуры отделена от HTTP: её можно проверить обычным unit-тестом.
// Это базовая проверка типа, а не антивирус или полный разбор PDF/изображения.
export function checkDocumentFile(file: Express.Multer.File) {
  if (!file.size) throw invalid('Пустой файл нельзя загрузить');
  const bytes = file.buffer;
  const detected = bytes.subarray(0, 5).equals(Buffer.from('%PDF-')) ? 'application/pdf'
    : bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png'
      : bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? 'image/jpeg' : null;
  if (!detected || detected !== file.mimetype) {
    throw new HttpError(415, 'unsupported_media_type', 'Разрешены PDF, JPEG и PNG с соответствующим содержимым');
  }
  return detected;
}

export class FileStorage {
  readonly directory: string;
  constructor(directory: string) {
    this.directory = directory;
    mkdirSync(directory, { recursive: true });
  }
  path(key: string) {
    // В путь не попадёт пользовательское имя или ../.
    if (!/^[a-f0-9-]{36}$/.test(key)) throw new Error('Invalid internal storage key');
    return join(this.directory, key);
  }
  save(bytes: Buffer) {
    const key = randomUUID();
    writeFileSync(this.path(key), bytes, { flag: 'wx', mode: 0o600 });
    return key;
  }
  remove(key: string) {
    try { unlinkSync(this.path(key)); }
    catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
  }
  removeAfterCommit(keys: string[]) {
    for (const key of keys) {
      try { this.remove(key); }
      catch { console.error('HomeBox: файл без метаданных будет удалён при следующей очистке'); }
    }
  }
  exists(key: string) { return existsSync(this.path(key)); }

  // Запускается до обслуживания запросов. Свежие файлы не затрагиваются.
  cleanupOrphans(db: DatabaseSync) {
    const known = new Set(db.prepare('SELECT storage_key FROM documents').all().map(row => row.storage_key));
    for (const key of readdirSync(this.directory)) {
      if (!/^[a-f0-9-]{36}$/.test(key) || known.has(key)) continue;
      if (Date.now() - statSync(this.path(key)).mtimeMs > 60 * 60 * 1000) this.removeAfterCommit([key]);
    }
  }
}
