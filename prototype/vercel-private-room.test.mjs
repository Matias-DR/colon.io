import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import roomFunction from '../api/v1/private-room.mjs';
import { createVercelRoomHandler } from '../server/vercel-private-room.mjs';
import { roomRedisFixture } from '../scripts/upstash-room-fixture.mjs';

const origin = 'https://rooms.example.test';
const api = '/api/v1/private-room';
const configuration = {
  VERCEL_ENV: 'production',
  COLONYWAR_PUBLIC_ORIGIN: origin,
  COLONYWAR_ROOM_STATE_KEY: Buffer.alloc(32, 114).toString('base64url'),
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
  const link = '/online/:code([A-Za-z0-9_-]{24})';
  assert.deepEqual(config.rewrites, [
    { source: '/online', destination: '/index.html' },
    { source: link, destination: '/index.html' },
  ]);
  assert.deepEqual(config.headers.find(rule => rule.source === link).headers,
    config.headers.find(rule => rule.source === '/online').headers);
  assert.ok(config.functions['api/v1/private-room.mjs']);
  assert.equal(typeof roomFunction.fetch, 'function');
});

test('the exported Function warns once across retries on the same instance', () => {
  const script = `
    import assert from 'node:assert/strict';
    import roomFunction from ${JSON.stringify(new URL('../api/v1/private-room.mjs', import.meta.url).href)};
    for (let i = 0; i < 3; i++) {
      const response = await roomFunction.fetch(new Request(${JSON.stringify(origin + api + '?diagnostico=1')}, {
        headers: { Host: 'rooms.example.test' },
      }));
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'server_error' });
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.has('set-cookie'), false);
    }
  `;
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    env: { ...configuration, COLONYWAR_ROOM_STATE_KEY: 'synthetic-invalid-state-key' },
    encoding: 'utf8', timeout: 10_000,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, '');
  assert.equal(child.stderr.trim(), '[private-room] startup_failed invalid_room_state_key');
});

test('startup failures log only their reason once and keep the public 503 unchanged', async () => {
  let attempts = 0;
  for (const [overrides, reason] of [
    [{ VERCEL_ENV: 'preview' }, 'not_production'],
    [{ VERCEL_ENV: undefined }, 'not_production'],
    [{ COLONYWAR_PUBLIC_ORIGIN: undefined }, 'invalid_public_origin'],
    [{ COLONYWAR_PUBLIC_ORIGIN: origin + '/' }, 'invalid_public_origin'],
    [{ COLONYWAR_PUBLIC_ORIGIN: origin + '/synthetic-private-path' }, 'invalid_public_origin'],
    [{ COLONYWAR_PUBLIC_ORIGIN: origin.replace('https:', 'http:') }, 'invalid_public_origin'],
    [{ COLONYWAR_ROOM_STATE_KEY: undefined }, 'invalid_room_state_key'],
    [{ COLONYWAR_ROOM_STATE_KEY: 'synthetic-invalid-secret' }, 'invalid_room_state_key'],
    [{ COLONYWAR_ROOM_STATE_KEY: configuration.COLONYWAR_ROOM_STATE_KEY.slice(0, -1) + 'B' }, 'invalid_room_state_key'],
    [{ UPSTASH_REDIS_REST_URL: 'not-a-url' }, 'invalid_redis_rest_url'],
    [{ UPSTASH_REDIS_REST_URL: 'https://synthetic-user:synthetic-password@fixture.upstash.io' }, 'invalid_redis_rest_url'],
    [{ UPSTASH_REDIS_REST_TOKEN: undefined, KV_REST_API_TOKEN: 'synthetic-unpaired-token' }, 'invalid_redis_rest_token'],
  ]) {
    const reports = [];
    const handle = createVercelRoomHandler({ ...configuration, ...overrides }, {
      warn: (...args) => reports.push(args),
      fetch: async () => { attempts++; throw new Error('Unexpected Redis call'); },
    });
    for (let i = 0; i < 3; i++) {
      const response = await handle(createRequest({ url: origin + api + '?diagnostico=1', create: false }));
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'server_error' });
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.has('set-cookie'), false);
    }
    assert.deepEqual(reports, [['[private-room] startup_failed ' + reason]]);
  }
  assert.equal(attempts, 0);
});

test('unexpected request errors are logged once without copying the exception or breaking subsequent reads', async () => {
  const reports = [];
  let attempts = 0;
  const handle = createVercelRoomHandler(configuration, {
    warn: (...args) => {
      reports.push(args);
      throw new Error('Synthetic logging sink failure');
    },
    fetch: async () => { attempts++; throw new Error('Unexpected Redis call'); },
  });
  for (let i = 0; i < 3; i++) {
    const request = createRequest({ create: false });
    Object.defineProperty(request, 'headers', { get() { throw new Error('synthetic-private-exception'); } });
    const response = await handle(request);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'server_error' });
    assert.equal(response.headers.has('set-cookie'), false);
  }
  const read = await handle(createRequest({ create: false }));
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), { room: null });
  assert.deepEqual(reports, [['[private-room] request_failed unexpected_request_error']]);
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
  const { invite, ...created } = await response.json();
  assert.match(invite, /^[A-Za-z0-9_-]{24}$/);
  const resumed = await createVercelRoomHandler(env, dependencies)(createRequest({ create: false, headers: { Cookie: session } }));
  assert.deepEqual(await resumed.json(), created);
});
