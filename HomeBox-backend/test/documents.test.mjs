import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync, writeFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../src/db.ts';
import { createApp } from '../src/app.ts';
import { FileStorage } from '../src/storage.ts';
import { warrantyDates, warrantyStatus } from '../src/warranty.ts';

test('Гарантии: границы дат и московский календарный день', () => {
  const dates = warrantyDates(new Date('2026-11-26T22:00:00Z'));
  assert.equal(dates.today, '2026-11-27');
  assert.equal(dates.soon, '2026-12-27');
  for (const [end, expected] of [[null, 'not_set'], ['2026-11-26', 'expired'],
    ['2026-11-27', 'expiring'], ['2026-12-27', 'expiring'], ['2026-12-28', 'active']]) {
    assert.equal(warrantyStatus(end, dates), expected);
  }
});

test('Документы: загрузка, изоляция, скачивание, очистка и сохранность SQLite', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'homebox-doc-test-'));
  const db = openDatabase(join(temp, 'test.sqlite'));
  const storage = new FileStorage(join(temp, 'uploads'));
  const server = createApp(db, 'a-test-secret-that-is-not-used-in-production', undefined, storage).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
    rmSync(temp, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const api = `http://127.0.0.1:${server.address().port}/api/v1`;
  async function call(method, path, token, body, expected = 200) {
    const response = await fetch(api + path, { method, headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    assert.equal(response.status, expected, `${method} ${path}`);
    return response;
  }
  async function setup(email) {
    const credentials = { email, password: 'a-long-test-password' };
    await call('POST', '/users', null, credentials, 201);
    const token = (await (await call('POST', '/auth/login', null, credentials)).json()).access_token;
    await call('POST', '/apartment', token, { name: 'Test apartment' }, 201);
    return token;
  }
  const token = await setup('first@example.test');
  const other = await setup('other@example.test');
  const item = await (await call('POST', '/items', token, { name: 'Fridge', category_id: 1 }, 201)).json();
  const pdf = Buffer.from('%PDF-1.4\nTest document\n%%EOF');
  function form(bytes = pdf, type = 'application/pdf', documentType = 'receipt') {
    const body = new FormData();
    body.append('document_type', documentType);
    body.append('file', new Blob([bytes], { type }), 'Чек-receipt.pdf');
    return body;
  }
  const upload = `/items/${item.item_id}/documents`;
  await call('POST', upload, null, form(), 401);
  await call('POST', upload, other, form(), 404);
  await call('POST', upload, token, form(Buffer.from('fake pdf')), 415);
  await call('POST', upload, token, form(Buffer.alloc(0)), 400);
  await call('POST', upload, token, form(pdf, 'application/pdf', 'bad'), 400);
  await call('POST', upload, token, form(Buffer.alloc(10 * 1024 * 1024 + 1, 65)), 413);
  assert.equal(readdirSync(storage.directory).length, 0);
  const doc = await (await call('POST', upload, token, form(), 201)).json();
  assert.equal(doc.size_bytes, pdf.length);
  assert.equal(doc.file_name, 'Чек-receipt.pdf');
  assert.equal('storage_key' in doc, false);
  const download = `/documents/${doc.document_id}/content`;
  await call('GET', download, other, null, 404);
  await call('DELETE', `/documents/${doc.document_id}`, other, null, 404);
  const file = await call('GET', download, token);
  assert.match(file.headers.get('content-type'), /application\/pdf/);
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf);
  const list = await (await call('GET', '/documents?document_type=receipt&q=receipt', token)).json();
  assert.equal(list.total, 1);
  const dashboard = await (await call('GET', '/dashboard', token)).json();
  assert.equal(dashboard.items_count, 1);
  assert.equal(dashboard.documents_count, 1);
  assert.equal((await (await call('GET', '/dashboard', other)).json()).items_count, 0);

  // Закрытие и повторное открытие файла БД не теряет записи.
  const reopened = openDatabase(join(temp, 'test.sqlite'));
  assert.equal(reopened.prepare('SELECT COUNT(*) AS n FROM documents').get().n, 1);
  reopened.close();
  await call('DELETE', `/documents/${doc.document_id}`, token, null, 204);
  assert.equal(readdirSync(storage.directory).length, 0);
  await call('POST', upload, token, form(), 201);
  await call('DELETE', `/items/${item.item_id}`, token, null, 204);
  assert.equal(readdirSync(storage.directory).length, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM documents').get().n, 0);
  const orphan = randomUUID();
  writeFileSync(storage.path(orphan), 'orphan');
  utimesSync(storage.path(orphan), new Date(0), new Date(0));
  storage.cleanupOrphans(db);
  assert.equal(readdirSync(storage.directory).length, 0);
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
});
