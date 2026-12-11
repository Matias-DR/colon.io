import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import roomFunction from '../api/v1/private-room.mjs';
import { createVercelRoomHandler } from '../server/vercel-private-room.mjs';
import { roomRedisFixture } from '../scripts/upstash-room-fixture.mjs';

const origin = 'https://rooms.example.test';
const api = '/api/v1/private-room';
const configuration = {
  VERCEL_ENV: 'production',
  RISKON_PUBLIC_ORIGIN: origin,
  RISKON_ROOM_STATE_KEY: Buffer.alloc(32, 114).toString('base64url'),
  UPSTASH_REDIS_REST_URL: 'https://integration-fixture.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'synthetic-cloud-test-token',
};

function createRequest({ url = origin + api, headers = {}, create = true } = {}) {
  return new Request(url, {
    method: create ? 'POST' : 'GET',
    headers: { Host: 'rooms.example.test', ...(create ? { Origin: origin, 'Content-Type': 'application/json' } : {}), ...headers },
    body: create ? JSON.stringify({ type: 'create' }) : undefined,
  });
}

test('one Vercel project packages the Vite frontend and the private-room Function without swallowing API paths', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(config.framework, 'vite');
  assert.equal(config.outputDirectory, 'dist');
  assert.equal(config.buildCommand, 'npm run build -- --mode vercel');
  assert.equal(config.trailingSlash, false);
  assert.deepEqual(config.rewrites, [{ source: '/online', destination: '/index.html' }]);
  assert.ok(config.functions['api/v1/private-room.mjs']);
  assert.equal(typeof roomFunction.fetch, 'function');
});

test('preview, missing or mixed secrets, and malformed origin fail closed without talking to Upstash', async () => {
  let attempts = 0;
  const dependencies = { fetch: async () => { attempts++; throw new Error('Unexpected Redis call'); } };
  for (const overrides of [
    { VERCEL_ENV: 'preview' }, { VERCEL_ENV: undefined }, { RISKON_ROOM_STATE_KEY: 'not-a-key' },
    { RISKON_PUBLIC_ORIGIN: origin + '/' }, { RISKON_PUBLIC_ORIGIN: origin.replace('https:', 'http:') },
    { UPSTASH_REDIS_REST_TOKEN: undefined, KV_REST_API_TOKEN: 'synthetic-unpaired-token' },
  ]) {
    const handle = createVercelRoomHandler({ ...configuration, ...overrides }, dependencies);
    const response = await handle(createRequest());
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'server_error' });
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.has('set-cookie'), false);
  }
  assert.equal(attempts, 0);
});

test('canonical production origin uses its paired REST settings across fresh Function handlers', async () => {
  const now = () => 1_795_000_000_000;
  const redis = roomRedisFixture(now);
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token, ...rest } = configuration;
  const env = { ...rest, KV_REST_API_URL: url, KV_REST_API_TOKEN: token };
  const dependencies = { now, fetch: async (target, options) => {
    assert.equal(String(target), url);
    assert.equal(new Headers(options.headers).get('authorization'), 'Bearer ' + token);
    return Response.json({ result: await redis.command(JSON.parse(options.body)) });
  } };
  const handle = createVercelRoomHandler(env, dependencies);
  const spoof = await handle(createRequest({ url: 'https://incorrect.example.test' + api,
    headers: { 'X-Forwarded-Host': 'rooms.example.test' } }));
  assert.equal(spoof.status, 400);
  assert.equal(redis.calls.length, 0);
  const response = await handle(createRequest());
  assert.equal(response.status, 200);
  const session = response.headers.get('set-cookie').split(';')[0];
  assert.match(response.headers.get('set-cookie'), /^__Host-riskon_room=[\w-]+; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
  const created = await response.json();
  const resumed = await createVercelRoomHandler(env, dependencies)(createRequest({ create: false, headers: { Cookie: session } }));
  assert.deepEqual(await resumed.json(), created);
});
