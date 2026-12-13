import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { openDatabase } from './db.ts';
import { FileStorage } from './storage.ts';
import { resolve } from 'node:path';

const configuredSecret = process.env.JWT_SECRET;
if ((!configuredSecret && process.env.NODE_ENV === 'production') ||
    (configuredSecret && Buffer.byteLength(configuredSecret) < 32)) {
  throw new Error('Укажи случайный JWT_SECRET не короче 32 байт');
}
const secret = configuredSecret || randomBytes(32).toString('hex');
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT должен быть числом от 1 до 65535');
const host = process.env.HOST || '127.0.0.1';
const dataDirectory = process.env.DATA_DIR ? resolve(process.env.DATA_DIR)
  : fileURLToPath(new URL('../data', import.meta.url));
const db = openDatabase(resolve(dataDirectory, 'HomeBox.sqlite'));
const storage = new FileStorage(resolve(dataDirectory, 'uploads'));
storage.cleanupOrphans(db);
const staticDirectory = process.env.STATIC_DIR ? resolve(process.env.STATIC_DIR) : undefined;
const server = createApp(db, secret, process.env.FRONTEND_ORIGIN, storage, staticDirectory).listen(port, host, () => {
  console.log(`HomeBox API: http://${host}:${port}/api/v1/health`);
  console.log(`Swagger UI:  http://${host}:${port}/docs`);
});
process.once('SIGINT', () => server.close(() => db.close()));
process.once('SIGTERM', () => server.close(() => db.close()));
