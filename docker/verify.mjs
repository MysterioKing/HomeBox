import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

// Запускать только на проверочном контейнере с отдельным томом.
const [mode = 'create', base = 'http://127.0.0.1:8081', stateFile = 'verify.state.json'] = process.argv.slice(2);
const saved = mode === 'verify' ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
let token = saved.token || null;
async function api(path, method = 'GET', body, status = 200) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(base + '/api/v1' + path, { method, headers,
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, status, `${method} ${path}: ${response.status}`);
  return status === 204 ? undefined : response.json();
}
assert.deepEqual(await api('/health'), { status: 'ok' });
const html = await (await fetch(base + '/items', { signal: AbortSignal.timeout(10000) })).text();
assert.match(html, /id="root"/);
const asset = html.match(/src="([^"\s]+\.js)"/)[1];
assert.equal((await fetch(new URL(asset, base))).status, 200);
const unknown = await fetch(base + '/api/missing');
assert.equal(unknown.status, 404); assert.equal((await unknown.json()).code, 'not_found');
if (mode === 'create') {
  const email = `docker-${Date.now()}@example.test`, password = 'Docker-HomeBox-2026';
  await api('/users', 'POST', { email, password, display_name: 'Проверка Docker' }, 201);
  token = (await api('/auth/login', 'POST', { email, password })).access_token;
  await api('/apartment', 'POST', { name: 'Проверочная квартира' }, 201);
  await api('/apartment', 'POST', { name: 'Вторая квартира' }, 409);
  const room = await api('/rooms', 'POST', { name: 'Кухня' }, 201);
  const category = (await api('/categories')).items[0];
  const item = await api('/items', 'POST', { name: 'Холодильник Docker', category_id: category.category_id,
    room_id: room.room_id, purchase_price_kopecks: 3499950, purchase_date: '2026-01-01', warranty_end_date: '2099-01-01' }, 201);
  await api(`/items/${item.item_id}`, 'PATCH', { purchase_price_kopecks: -1 }, 400);
  await api(`/items/${item.item_id}`, 'PATCH', { notes: 'Сохраняется после пересоздания контейнера' });
  const bytes = readFileSync(new URL('../HomeBox-backend/postman/sample-receipt.pdf', import.meta.url));
  const form = new FormData(); form.set('document_type', 'receipt');
  form.set('file', new Blob([bytes], { type: 'application/pdf' }), 'docker-receipt.pdf');
  const document = await api(`/items/${item.item_id}/documents`, 'POST', form, 201);
  writeFileSync(stateFile, JSON.stringify({ token, itemId: item.item_id, documentId: document.document_id,
    pdf: bytes.toString('base64'), createdAt: new Date().toISOString() }, null, 2));
  console.log('PASS: SPA, assets, health, registration, login, apartment, room, item, validation, PDF upload');
} else if (mode === 'verify') {
  assert.equal((await api('/users/me')).display_name, 'Проверка Docker');
  const item = await api(`/items/${saved.itemId}`);
  assert.equal(item.name, 'Холодильник Docker');
  assert.equal(item.notes, 'Сохраняется после пересоздания контейнера');
  assert.equal(item.warranty_status, 'active');
  const response = await fetch(base + `/api/v1/documents/${saved.documentId}/content`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from(saved.pdf, 'base64'));
  console.log('PASS: existing JWT, SQLite records and identical PDF survive container recreation');
} else throw new Error('Mode must be create or verify');
