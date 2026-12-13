import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../../HomeBox-backend/src/db.ts';
import { createApp } from '../../HomeBox-backend/src/app.ts';
import { FileStorage } from '../../HomeBox-backend/src/storage.ts';

// Изолированная БД: тесты не обращаются к рабочей базе пользователя.
const directory = mkdtempSync(join(tmpdir(), 'homebox-ui-'));
const db = openDatabase(join(directory, 'test.sqlite'));
const storage = new FileStorage(join(directory, 'uploads'));
const server = createApp(db, 'homebox-browser-test-secret-not-production', undefined, storage).listen(38427, '127.0.0.1');
function stop() { server.close(() => { db.close(); rmSync(directory, { recursive: true, force: true }); process.exit(0); }); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);
