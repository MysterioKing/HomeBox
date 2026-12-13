import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';

// Ключ хранится вместе с данными, а не в слоях публичного образа.
const directory = resolve(process.env.DATA_DIR || '/app/data');
mkdirSync(directory, { recursive: true });
if (!process.env.JWT_SECRET) {
  const filename = resolve(directory, '.jwt-secret');
  try { writeFileSync(filename, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 }); }
  catch (error) { if (error.code !== 'EEXIST') throw error; }
  const secret = readFileSync(filename, 'utf8').trim();
  if (Buffer.byteLength(secret) < 32) throw new Error('Stored JWT secret is invalid');
  process.env.JWT_SECRET = secret;
}
await import('../dist/server.js');
