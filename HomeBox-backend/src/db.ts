import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function openDatabase(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true });
  try {
    if (!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()) {
      db.exec('BEGIN');
      for (const file of ['schema.sql', 'seed.sql']) {
        db.exec(readFileSync(new URL(`../sql/${file}`, import.meta.url), 'utf8'));
      }
      db.exec('COMMIT');
    }
    // Встроенный lower() SQLite не приводит кириллицу к нижнему регистру.
    db.function('fold', { deterministic: true }, value => String(value).normalize('NFC').toLowerCase());
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}
