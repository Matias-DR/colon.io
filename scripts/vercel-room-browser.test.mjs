import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createVercelRoomHandler } from '../server/vercel-private-room.mjs';
import { roomRedisFixture } from './upstash-room-fixture.mjs';

const origin = 'https://rooms.example.test';
const api = '/api/v1/private-room';
const root = resolve(process.env.COLON_WEB_ROOT ?? 'dist');
const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = Object.fromEntries(config.headers.find(rule => rule.source === '/(.*)').headers.map(({ key, value }) => [key, value]));
const mime = { js: 'application/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', woff2: 'font/woff2' };

// No DNS, provider account or Redis connection: the browser sees the production build,
// the configured headers/rewrite, and alternating real Function handlers over a local REST model.
test('two browser profiles play and reconnect using the production Vite entry and stateless Function', { timeout: 45_000 }, async t => {
  const redis = roomRedisFixture(Date.now);
  const env = {
    VERCEL_ENV: 'production', RISKON_PUBLIC_ORIGIN: origin,
    RISKON_ROOM_STATE_KEY: Buffer.alloc(32, 41).toString('base64url'),
    UPSTASH_REDIS_REST_URL: 'https://browser-fixture.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'synthetic-test-only-token',
  };
  const deps = { fetch: async (_url, options) => Response.json({ result: await redis.command(JSON.parse(options.body)) }) };
  const handlers = [createVercelRoomHandler(env, deps), createVercelRoomHandler(env, deps)];
  const browser = await chromium.launch();
  t.after(() => browser.close());
  let requests = 0;
  const outside = [], errors = [];
  async function tab() {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) { outside.push(url.origin); return route.abort(); }
      if (url.pathname === api) {
        const headers = new Headers(await req.allHeaders());
        headers.set('host', url.host); // HTTP authority is added by the network layer in a real deployment.
        const response = await handlers[requests++ % handlers.length](new Request(url, {
          method: req.method(), headers, body: req.postDataBuffer(),
        }));
        return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
      }
      const rewrite = config.rewrites.find(rule => rule.source === url.pathname);
      const path = rewrite?.destination ?? (url.pathname === '/' ? '/index.html' : url.pathname);
      if (path !== '/index.html' && !/^\/assets\/[a-z\d_.-]+$/i.test(path)) return route.fulfill({ status: 404 });
      return route.fulfill({ status: 200, headers, contentType: mime[path.split('.').pop()] ?? 'application/octet-stream',
        body: await readFile(join(root, path.slice(1))) });
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(10_000);
    return page;
  }

  const host = await tab(), guest = await tab();
  await host.goto(origin + '/?lang=en');
  await host.getByRole('link', { name: 'Private multiplayer' }).waitFor();
  assert.ok(await host.evaluate(async () =>
    (await document.fonts.load('600 16px "Space Grotesk Variable"')).length > 0));
  await host.getByRole('link', { name: 'Private multiplayer' }).click();
  await host.getByRole('button', { name: 'Create private room' }).click();
  await host.getByRole('button', { name: 'Generate invitation' }).click();
  const invite = await host.locator('#coast-invite-code').inputValue();
  await guest.goto(origin + '/online?lang=en');
  await guest.getByLabel('Invitation code').fill(invite);
  await guest.getByRole('button', { name: 'Join room' }).click();
  await guest.getByRole('heading', { name: 'Private lobby' }).waitFor();
  await host.getByRole('button', { name: 'Start match' }).click();
  const board = '#amber-coast[data-room-revision]';
  await guest.locator(board).waitFor();
  await host.locator('#coast-map [data-kind=vertex]').first().click();
  await guest.locator(board + '[data-phase="setup-road"]').waitFor();
  const revision = await guest.locator(board).getAttribute('data-room-revision');
  await guest.reload();
  await guest.locator(board + '[data-phase="setup-road"]').waitFor();
  assert.equal(await guest.locator(board).getAttribute('data-room-revision'), revision);
  assert.ok(!host.url().includes(invite) && !guest.url().includes(invite));
  const seat = (await guest.context().cookies(origin)).find(cookie => cookie.name === '__Host-riskon_room');
  assert.ok(seat?.httpOnly && seat.secure && seat.sameSite === 'Strict');
  assert.equal(await guest.evaluate(() => document.cookie), '');
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
});
