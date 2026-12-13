import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/db.ts';
import { FileStorage } from '../src/storage.ts';

test('Один сервер отдаёт SPA и API, не подменяя ошибки API страницей сайта', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'homebox-static-'));
  const publicDir = join(directory, 'public');
  mkdirSync(join(publicDir, 'assets'), { recursive: true });
  writeFileSync(join(publicDir, 'index.html'), '<!doctype html><div id="root">HomeBox test SPA</div>');
  writeFileSync(join(publicDir, 'assets', 'app.js'), 'console.log("HomeBox")');
  const db = openDatabase(join(directory, 'test.sqlite'));
  const server = createApp(db, 'homebox-static-test-secret-32-characters', undefined,
    new FileStorage(join(directory, 'uploads')), publicDir).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const route of ['/', '/items', '/items/1/edit', '/profile']) {
      const response = await fetch(url + route);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /HomeBox test SPA/);
    }
    assert.match(await (await fetch(url + '/assets/app.js')).text(), /console.log/);
    assert.deepEqual(await (await fetch(url + '/api/v1/health')).json(), { status: 'ok' });
    for (const route of ['/api/missing', '/missing.js']) {
      const response = await fetch(url + route);
      assert.equal(response.status, 404);
      assert.equal((await response.json()).code, 'not_found');
    }
    const secured = await fetch(url + '/api/v1/items');
    assert.equal(secured.status, 401);
    assert.match(secured.headers.get('content-type'), /application\/json/);
  } finally {
    await new Promise(resolve => server.close(resolve)); db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
