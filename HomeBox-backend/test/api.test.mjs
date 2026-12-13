import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/db.ts';

test('HomeBox: сценарий от регистрации до удаления вещи', async t => {
  const db = openDatabase(':memory:');
  const server = createApp(db, randomBytes(32).toString('hex')).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    db.close();
  });
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/v1`;
  const origin = new URL(url).origin;
  const docs = await fetch(origin + '/docs');
  assert.equal(docs.status, 200);
  assert.match(await docs.text(), /SwaggerUIBundle/);
  for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
    assert.equal((await fetch(`${origin}/docs/${file}`, { method: 'HEAD' })).status, 200);
  }
  const specResponse = await fetch(origin + '/openapi.json');
  assert.equal(specResponse.status, 200);
  const spec = await specResponse.json();
  assert.equal(spec.openapi, '3.0.3');
  assert.equal(spec.servers[0].url, '/api/v1');
  assert.equal(Object.values(spec.paths).flatMap(Object.keys).length, 23);
  assert.deepEqual(spec.paths['/auth/login'].post.security, []);
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
  async function request(method, path, status, body, token) {
    const response = await fetch(url + path, { method, headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }, body: body === undefined ? undefined : JSON.stringify(body) });
    const result = response.status === 204 ? undefined : await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(result)}`);
    return result;
  }
  const get = (path, status, token) => request('GET', path, status, undefined, token);
  const password = 'local-demo-password';
  async function user(email) {
    const profile = await request('POST', '/users', 201, { email, password });
    assert.equal('password_hash' in profile, false);
    assert.notEqual(db.prepare('SELECT password_hash FROM users WHERE user_id = ?').get(profile.user_id).password_hash, password);
    return (await request('POST', '/auth/login', 200, { email, password })).access_token;
  }

  await get('/health', 200);
  await get('/items', 401);
  await get('/items', 401, 'wrong-token');
  const first = await user('first@example.test');
  await request('POST', '/users', 409, { email: 'FIRST@example.test', password });
  await request('POST', '/auth/login', 401, { email: 'first@example.test', password: 'wrong-password' });
  await get('/users/me', 200, first);
  assert.equal((await request('PATCH', '/users/me', 200, { display_name: 'Сеня' }, first)).display_name, 'Сеня');
  await get('/items', 404, first);
  await request('POST', '/apartment', 201, { name: 'Моя квартира' }, first);
  await request('POST', '/apartment', 409, { name: 'Вторая квартира' }, first);
  assert.equal((await request('PATCH', '/apartment', 200, { name: 'Дом' }, first)).name, 'Дом');
  const room = await request('POST', '/rooms', 201, { name: 'Кухня' }, first);
  await request('POST', '/rooms', 409, { name: ' Кухня ' }, first);
  await request('PATCH', `/rooms/${room.room_id}`, 200, { name: 'Большая кухня' }, first);
  assert.equal((await get('/rooms', 200, first)).total, 1);
  const categories = await get('/categories', 200, first);
  assert.equal(categories.total, 5);

  const form = { name: 'Холодильник', category_id: categories.items[0].category_id, room_id: room.room_id };
  await request('POST', '/items', 400, { ...form, category_id: 999 }, first);
  await request('POST', '/items', 400, { ...form, purchase_date: '2025-02-30' }, first);
  await request('POST', '/items', 400, { ...form, purchase_price_kopecks: -1 }, first);
  const item = await request('POST', '/items', 201, form, first);
  const path = `/items/${item.item_id}`;
  assert.equal(item.warranty_status, 'not_set');
  assert.equal(item.document_count, 0);
  assert.equal((await get('/items?q=' + encodeURIComponent('ХОЛОД') + '&limit=1', 200, first)).total, 1);
  assert.equal((await get('/items?warranty_status=expired', 200, first)).total, 0);
  await get('/items?limit=0', 400, first);
  await request('PATCH', path, 400, { purchase_date: '2024-03-10', warranty_end_date: '2024-01-10' }, first);
  await request('PATCH', path, 400, { apartment_id: 123 }, first);
  const edited = await request('PATCH', path, 200, { warranty_end_date: '2020-01-01', notes: 'Чек в коробке' }, first);
  assert.equal(edited.warranty_status, 'expired');
  assert.equal((await get('/items?warranty_status=expired', 200, first)).total, 1);

  const second = await user('second@example.test');
  await request('POST', '/apartment', 201, { name: 'Другая квартира' }, second);
  await get(path, 404, second);
  await request('PATCH', path, 404, { name: 'Чужая вещь' }, second);
  await request('DELETE', path, 404, undefined, second);
  await request('POST', '/items', 400, form, second);
  await request('DELETE', `/rooms/${room.room_id}`, 204, undefined, first);
  assert.equal((await get(path, 200, first)).room_id, null);
  await request('DELETE', path, 204, undefined, first);
  await get(path, 404, first);
  assert.equal((await get('/items', 200, first)).total, 0);
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
});
