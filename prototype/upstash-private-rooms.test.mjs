import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import test from 'node:test';
import { createUpstashRedis } from '../server/upstash-redis.mjs';
import { createUpstashRoomRepository } from '../server/upstash-room-repository.mjs';
import { handlePrivateRoomRequest } from '../server/private-room-api.mjs';
import { createOnlineMatch } from '../server/coast-match.mjs';
import { roomRedisFixture } from '../scripts/upstash-room-fixture.mjs';

const origin = 'https://rooms.example.test';
const api = '/api/v1/private-room';
const time = 1_795_000_000_000;
const fakeSecret = 'synthetic-test-bearer-not-a-real-credential';

test('Upstash REST uses JSON POST at the configured HTTPS origin and hides upstream errors', async () => {
  const url = 'https://fixture.upstash.io';
  let calls = 0;
  const redis = createUpstashRedis({ url, token: fakeSecret, fetch: async (target, options) => {
    calls++;
    assert.equal(String(target), url);
    assert.equal(options.method, 'POST');
    const headers = new Headers(options.headers);
    assert.equal(headers.get('authorization'), 'Bearer ' + fakeSecret);
    assert.equal(headers.get('content-type'), 'application/json');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    assert.deepEqual(JSON.parse(options.body), ['GET', 'room:fixture']);
    return Response.json(calls === 1 ? { result: 'encrypted' } : { error: `credential ${fakeSecret}` });
  } });
  assert.equal(await redis.command(['GET', 'room:fixture']), 'encrypted');
  await assert.rejects(redis.command(['GET', 'room:fixture']), error => !error.message.includes(fakeSecret));
  for (const bad of ['http://fixture.upstash.io', 'https://fixture.upstash.io.other.test', 'https://fixture.upstash.io/path', 'https://user@fixture.upstash.io', 'https://fixture.upstash.io/?token=x']) {
    assert.throws(() => createUpstashRedis({ url: bad, token: fakeSecret }));
  }
  assert.equal(calls, 2);
});

function harness(t) {
  let clock = time;
  const now = () => clock;
  const redis = roomRedisFixture(now);
  const key = Buffer.alloc(32, 12);
  const matchFactory = options => createOnlineMatch({ ...options, seed: options.seed ?? 'CLOUD-ROOM-FIXTURE' });
  const handler = (selectedKey = key) => {
    // Each handler has its own repository and restores from shared storage on every request.
    const repository = createUpstashRoomRepository({ redis, origin, key: selectedKey, now });
    return request => handlePrivateRoomRequest(request, { origin, repository, matchFactory });
  };
  const send = async (handle, body, client = {}, headers = {}) => {
    const response = await handle(new Request(origin + api, {
      method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      headers: { Host: 'rooms.example.test', ...(body ? { Origin: origin, 'Content-Type': 'application/json' } : {}),
        ...(client.cookie ? { Cookie: client.cookie, 'X-Riskon-CSRF': client.csrf } : {}), ...headers },
    }));
    const data = await response.json();
    const cookie = response.headers.get('set-cookie');
    if (cookie) client.cookie = cookie.split(';')[0];
    if (data.csrf) client.csrf = data.csrf;
    return { status: response.status, data, headers: response.headers };
  };
  const command = (type, room, extra) => ({ type, roomId: room.id, revision: room.revision, ...extra });
  async function advanceConnected(ms, client) {
    while (ms > 20_000) {
      clock += 20_000;
      assert.ok((await send(handler(), null, client)).data.room);
      ms -= 20_000;
    }
    clock += ms;
  }
  return { redis, handler, send, command, advance: ms => { clock += ms; }, advanceConnected, key };
}

test('nicknames follow occupied seats across handlers and disappear with the room', async t => {
  const { handler, send, command, redis, advance } = harness(t);
  const host = {}, guest = {}, unnamed = {};
  const rejected = await send(handler(), { type: 'create', nickname: '\u202eunsafe' }, host);
  assert.equal(rejected.status, 400);
  assert.deepEqual(rejected.data, { error: 'invalid_nickname' });
  assert.equal(host.cookie, undefined);
  const opened = await send(handler(), { type: 'create', nickname: '  Mar Azul  ' }, host);
  assert.equal(opened.status, 200);
  assert.deepEqual(opened.data.room.nicknames, ['Mar Azul']);
  const invited = await send(handler(), command('invite', opened.data.room), host);
  const join = { type: 'join', invite: invited.data.invite };
  const joined = await send(handler(), join, unnamed);
  assert.equal(joined.status, 200);
  assert.deepEqual(joined.data.room.nicknames, ['Mar Azul', null]);
  for (const nickname of [42, 'x'.repeat(21), 'A\nB']) {
    const invalid = await send(handler(), { ...join, nickname }, guest);
    assert.equal(invalid.status, 400);
    assert.deepEqual(invalid.data, { error: 'invalid_nickname' });
    assert.equal(guest.cookie, undefined);
  }
  const named = await send(handler(), { ...join, nickname: '  Río  ' }, guest);
  assert.equal(named.status, 200);
  assert.deepEqual(named.data.room.nicknames, ['Mar Azul', null, 'Río']);
  assert.deepEqual((await send(handler(), null)).data, { room: null });
  assert.doesNotMatch(JSON.stringify([...redis.records]), /Mar Azul|Río/);
  assert.equal((await send(handler(), command('leave', named.data.room), unnamed)).status, 200);
  const { data: resumed } = await send(handler(), null, guest);
  assert.equal(resumed.room.seat, 1);
  assert.deepEqual(resumed.room.nicknames, ['Mar Azul', 'Río']);
  assert.equal((await send(handler(), command('leave', resumed.room), host)).status, 200);
  assert.deepEqual((await send(handler(), null, guest)).data, { room: null });
  const fresh = await send(handler(), { type: 'create', nickname: '   ' }, guest);
  assert.equal(fresh.status, 200);
  assert.equal(fresh.data.room.nicknames, undefined);
  advance(31 * 60_000);
  assert.deepEqual((await send(handler(), null, guest)).data, { room: null });
});

test('one room code admits three concurrent guests across handlers without overbooking', async t => {
  const { redis, handler, send, command } = harness(t);
  const host = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  const { data: invited } = await send(handler(), command('invite', opened.room), host);
  const join = { type: 'join', invite: invited.invite };
  const guests = [{}, {}, {}, {}];
  const admissions = await Promise.all(guests.map(client => send(handler(), join, client)));
  assert.deepEqual(admissions.map(result => result.status).sort(), [200, 200, 200, 404]);
  assert.ok(redis.conflicts > 0);
  const refused = admissions.findIndex(result => result.status === 404);
  assert.deepEqual(admissions[refused].data, { error: 'invite_unavailable' });
  assert.equal(guests[refused].cookie, undefined);
  const members = guests.filter(client => client.cookie);
  assert.equal(new Set(members.map(client => client.cookie)).size, 3);
  assert.equal(new Set(members.map(client => client.csrf)).size, 3);
  const resumed = await Promise.all(members.map(client => send(handler(), null, client)));
  assert.deepEqual(resumed.map(({ data }) => data.room.seat).sort(), [1, 2, 3]);
  for (const { data } of resumed) {
    assert.equal(data.room.playerCount, 4);
    assert.equal(data.room.host, false);
    assert.equal(data.room.inviteRevision, null);
  }
  const { data: full } = await send(handler(), null, host);
  assert.equal(full.room.inviteRevision, invited.room.inviteRevision);
  assert.equal(full.room.revision, invited.room.revision + 3);
  assert.equal((await send(handler(), command('leave', full.room), members[0])).status, 200);
  const replacement = await send(handler(), join, guests[refused]);
  assert.equal(replacement.status, 200);
  assert.equal(replacement.data.room.playerCount, 4);
  assert.equal((await send(handler(), command('leave', replacement.data.room), host)).status, 200);
  assert.equal((await send(handler(), join)).status, 404);
  assert.equal([...redis.records.keys()].filter(key => /:(room|seat|invite):/.test(key)).length, 0);
});

test('a lost join response must not allocate a second seat', async t => {
  const { redis, handler, send, command } = harness(t);
  const host = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  const { data: invited } = await send(handler(), command('invite', opened.room), host);
  const execute = redis.command;
  let commits = 0;
  redis.command = async args => {
    const result = await execute(args);
    if (args[0] === 'EVAL' && args[1].startsWith('-- riskon:commit:') && ++commits === 1) {
      throw new Error('Connection lost after commit');
    }
    return result;
  };
  const join = await send(handler(), { type: 'join', invite: invited.invite });
  assert.equal(join.status, 503);
  assert.equal(join.headers.get('set-cookie'), null);
  assert.equal(commits, 1);
  assert.equal((await send(handler(), null, host)).data.room.playerCount, 2);
});

test('private rooms survive fresh handlers and serialize same-revision moves across instances', async t => {
  const { redis, handler, send, command } = harness(t);
  const a = handler(), b = handler();
  const host = {}, member = {};
  const { data: created, headers } = await send(a, { type: 'create' }, host);
  assert.match(headers.get('set-cookie'), /^__Host-riskon_room=[\w-]+; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
  const { data: invited } = await send(b, command('invite', created.room), host);
  assert.equal(invited.invite.length, 24);
  assert.equal((await send(b, { type: 'join', invite: invited.invite }, member)).status, 200);
  const { data: lobby } = await send(handler(), null, host);
  const { data: started } = await send(a, command('start', lobby.room), host);
  assert.equal(started.room.playerCount, 2);
  const action = started.room.match.legal[0];
  const move = command('move', started.room, { action });
  assert.equal((await send(b, move, member)).status, 409);
  assert.equal((await send(b, move, host, { Origin: 'https://other.example.test' })).status, 403);
  const writes = await Promise.all([send(a, move, host), send(handler(), move, host)]);
  assert.deepEqual(writes.map(w => w.status).sort(), [200, 409]);
  assert.ok(redis.conflicts >= 1);
  const { data: resumed, headers: responseHeaders } = await send(handler(), null, member);
  assert.equal(responseHeaders.get('cache-control'), 'no-store');
  assert.equal(resumed.room.revision, started.room.revision + 1);
  assert.equal(resumed.room.match.state.phase, 'setup-road');
  assert.equal(resumed.room.match.state.players[0].resources, undefined);
  assert.equal(resumed.room.match.state.deck, undefined);
  assert.equal(resumed.room.match.journal.length, 1);
  assert.deepEqual((await send(handler())).data, { room: null });
  const db = JSON.stringify([...redis.records]);
  for (const privateValue of [host.cookie.split('=')[1], member.cookie.split('=')[1], invited.invite, started.csrf, 'CLOUD-ROOM-FIXTURE', 'resources', 'development']) {
    assert.ok(!db.includes(privateValue), 'Redis must not contain raw credentials or plaintext private state');
  }
  const oldSeat = { ...member };
  const left = await send(b, command('leave', resumed.room), member);
  assert.equal(left.status, 200);
  assert.deepEqual(left.data, { room: null });
  assert.deepEqual((await send(handler(), null, oldSeat)).data, { room: null });
  const remaining = await send(handler(), null, host);
  assert.equal(remaining.data.room?.id, resumed.room.id);
  assert.equal(remaining.data.room.revision, resumed.room.revision + 1);
  assert.equal([...redis.records.keys()].filter(key => key.includes(':seat:')).length, 1);
  assert.equal((await send(b, command('leave', remaining.data.room), host)).status, 200);
  assert.deepEqual((await send(handler(), null, host)).data, { room: null });
  assert.equal([...redis.records.keys()].filter(key => /:(room|seat|invite):/.test(key)).length, 0);
});

for (const phase of ['lobby', 'match']) {
  test(`the creator can leave a ${phase} last, but only with a valid current request`, async t => {
    const { handler, send, command, redis } = harness(t);
    const host = {}, guest = {};
    const { data: opened } = await send(handler(), { type: 'create' }, host);
    const joined = await send(handler(), { type: 'join', invite: opened.invite }, guest);
    const room = phase === 'match'
      ? (await send(handler(), command('start', joined.data.room), host)).data.room
      : joined.data.room;
    const snapshot = () => [...redis.records].find(([key]) => key.includes(':room:'))?.[1].value;
    const initial = snapshot();
    const malformed = await send(handler(), command('leave', room, { individual: false }), host);
    assert.equal(malformed.status, 400);
    assert.deepEqual(malformed.data, { error: 'invalid_request' });
    assert.equal(snapshot(), initial);
    assert.equal((await send(handler(), command('leave', room, { individual: true }), guest)).status, 200);
    const updated = snapshot();
    const stale = await send(handler(), command('leave', room, { individual: true }), host);
    assert.equal(stale.status, 409);
    assert.deepEqual(stale.data, { error: 'stale_room' });
    assert.equal(snapshot(), updated);
    const current = (await send(handler(), null, host)).data.room;
    assert.equal(current.playerCount, phase === 'lobby' ? 1 : 2);
    const closed = await send(handler(), command('leave', current, { individual: true }), host);
    assert.equal(closed.status, 200);
    assert.deepEqual(closed.data, { room: null });
    assert.equal(snapshot(), undefined);
    assert.equal((await send(handler(), { type: 'join', invite: opened.invite })).status, 404);
  });

  test(`a ${phase} survives an individual host exit and closes on the final departure`, async t => {
    const { handler, send, command, redis } = harness(t);
    const host = {}, guest = {}, last = {};
    const { data: opened } = await send(handler(), { type: 'create' }, host);
    await send(handler(), { type: 'join', invite: opened.invite }, guest);
    const joined = await send(handler(), { type: 'join', invite: opened.invite }, last);
    const room = phase === 'match'
      ? (await send(handler(), command('start', joined.data.room), host)).data.room
      : joined.data.room;
    const oldHost = { ...host };
    const exit = await send(handler(), command('leave', room, { individual: true }), host);
    assert.equal(exit.status, 200);
    assert.deepEqual(exit.data, { room: null });
    assert.deepEqual((await send(handler(), null, oldHost)).data, { room: null });
    const remaining = (await send(handler(), null, guest)).data.room;
    assert.equal(remaining.id, room.id);
    assert.equal(remaining.host, phase === 'lobby');
    assert.equal(remaining.seat, phase === 'lobby' ? 0 : 1);
    assert.equal((await send(handler(), command('leave', remaining), oldHost)).status, 403);
    assert.equal((await send(handler(), command('leave', remaining, { individual: true }), guest)).status, 200);
    const final = (await send(handler(), null, last)).data.room;
    assert.equal(final.id, room.id);
    assert.equal(final.seat, phase === 'lobby' ? 0 : 2);
    const closed = await send(handler(), command('leave', final, { individual: true }), last);
    assert.equal(closed.status, 200);
    assert.deepEqual(closed.data, { room: null });
    assert.deepEqual([...redis.records.keys()].filter(key => /:(room|seat|invite):/.test(key)), []);
  });
}

for (const phase of ['lobby', 'match']) {
  test(`Redis expires a ${phase} 30 seconds after the last member poll across handlers`, async t => {
    const { handler, send, command, advance, redis } = harness(t);
    const host = {}, guest = {};
    const { data: opened } = await send(handler(), { type: 'create' }, host);
    const joined = await send(handler(), { type: 'join', invite: opened.invite }, guest);
    if (phase === 'match') await send(handler(), command('start', joined.data.room), host);
    const keys = [...redis.records.keys()].filter(key => /:(room|seat|invite):/.test(key));
    const roomKey = keys.find(key => key.includes(':room:'));
    const snapshot = redis.get(roomKey);
    advance(29_999);
    const { data: poll } = await send(handler(), null, guest);
    assert.equal(poll.room.id, opened.room.id);
    assert.equal(redis.get(roomKey), snapshot);
    advance(29_999);
    assert.ok(keys.every(key => redis.get(key) !== null));
    assert.deepEqual((await send(handler())).data, { room: null });
    advance(1);
    assert.ok(keys.every(key => redis.get(key) === null));
    assert.deepEqual((await send(handler(), null, host)).data, { room: null });
    assert.deepEqual((await send(handler(), null, guest)).data, { room: null });
    const stale = await send(handler(), command('invite', poll.room), host);
    assert.equal(stale.status, 403);
    assert.deepEqual(stale.data, { error: 'forbidden' });
    assert.equal((await send(handler(), { type: 'join', invite: opened.invite })).status, 404);
    assert.equal((await send(handler(), { type: 'create' }, host)).status, 200);
    assert.ok(keys.every(key => redis.get(key) === null));
  });
}

test('Redis preserves a connected match and seat numbers until the host closes it', async t => {
  const { handler, send, command, advanceConnected, redis } = harness(t);
  const host = {}, guest = {}, other = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  await send(handler(), { type: 'join', invite: opened.invite }, guest);
  const joined = await send(handler(), { type: 'join', invite: opened.invite }, other);
  const started = await send(handler(), command('start', joined.data.room), host);
  assert.equal(started.status, 200);
  await advanceConnected(60_000, guest);
  const records = [...redis.records].filter(([key]) => /:(room|seat):/.test(key));
  assert.equal(records.length, 4);
  assert.ok(records.every(([, record]) => record.until === time + 70_000));
  const { data: resumed } = await send(handler(), null, guest);
  assert.equal(resumed.room?.id, opened.room.id);
  const oldSeat = { ...guest };
  assert.equal((await send(handler(), command('leave', resumed.room), guest)).status, 200);
  const { data: remaining } = await send(handler(), null, other);
  assert.equal(remaining.room.seat, 2);
  assert.deepEqual(remaining.room.match.state.players.filter(p => p.resources).map(p => p.id), [2]);
  assert.equal((await send(handler(), command('leave', remaining.room), oldSeat)).status, 403);
  assert.equal((await send(handler(), command('leave', remaining.room), host)).status, 200);
  assert.deepEqual((await send(handler(), null, other)).data, { room: null });
  assert.equal([...redis.records.keys()].filter(key => /:(room|seat|invite):/.test(key)).length, 0);
});

test('Redis deadlines protect idle rooms and invitations even when a new handler polls', async t => {
  const { redis, handler, send, advance, advanceConnected } = harness(t);
  const host = {};
  const { data: invited } = await send(handler(), { type: 'create' }, host);
  assert.equal(invited.room.inviteRemainingMs, 15 * 60_000);
  await advanceConnected(14 * 60_000, host);
  const joined = await send(handler(), { type: 'join', invite: invited.invite });
  assert.equal(joined.status, 200);
  assert.equal(Object.hasOwn(joined.data, 'invite'), false);
  assert.equal(Object.hasOwn(joined.data.room, 'inviteRemainingMs'), false);
  assert.equal((await send(handler(), null, host)).data.room.inviteRemainingMs, 60_000);
  await advanceConnected(60_000, host);
  assert.equal((await send(handler(), { type: 'join', invite: invited.invite })).status, 404);
  const poll = await send(handler(), null, host);
  assert.equal(poll.data.room.revision, joined.data.room.revision);
  assert.equal(poll.data.room.inviteRevision, null);
  assert.equal(Object.hasOwn(poll.data.room, 'inviteRemainingMs'), false);
  assert.ok([...redis.records.values()].some(record => record.until === time + 15 * 60_000 + 30_000));
  advance(30_000);
  assert.deepEqual((await send(handler(), null, host)).data, { room: null });
});

test('rejected access cannot rewrite the encrypted room or extend its deadline', async t => {
  const { redis, handler, send, command, advance } = harness(t);
  const host = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  const { data: invited } = await send(handler(), command('invite', opened.room), host);
  const key = [...redis.records.keys()].find(key => key.endsWith(':room:' + opened.room.id));
  assert.ok(key);
  const snapshot = structuredClone(redis.records.get(key)); // ciphertext and absolute expiry
  advance(1_000);
  const mutation = command('leave', invited.room);
  for (const [body, client, headers, status, error] of [
    [mutation, host, { 'X-Riskon-CSRF': '0'.repeat(43) }, 403, 'forbidden'],
    [mutation, host, { Origin: 'https://other.example.test' }, 403, 'forbidden'],
    [{ ...mutation, revision: -1 }, host, {}, 400, 'invalid_request'],
    [{ type: 'join', invite: invited.invite.slice(0, -1) + '!' }, {}, {}, 404, 'invite_unavailable'],
  ]) {
    const rejected = await send(handler(), body, client, headers);
    assert.equal(rejected.status, status);
    assert.deepEqual(rejected.data, { error });
    assert.equal(rejected.headers.has('set-cookie'), false);
    assert.deepEqual(redis.records.get(key), snapshot);
  }
  assert.deepEqual((await send(handler())).data, { room: null });
  assert.deepEqual(redis.records.get(key), snapshot);
});

test('bad storage and an isolated deployment never fall back to per-instance state', async t => {
  const { redis, handler, send } = harness(t);
  const host = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  const record = [...redis.records].find(([key]) => key.endsWith(':room:' + opened.room.id));
  assert.ok(record);
  assert.deepEqual((await send(handler(Buffer.alloc(32, 13)), null, host)).data, { room: null });
  record[1].value = record[1].value.slice(0, -5) + 'AAAAA';
  const corrupt = await send(handler(), null, host);
  assert.equal(corrupt.status, 503);
  assert.deepEqual(corrupt.data, { error: 'server_error' });
  redis.fail();
  const failed = await send(handler(), { type: 'create' });
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.has('set-cookie'), false);
});

test('cold handlers share capacity and write throttling and free disconnected rooms', async t => {
  const { handler, send, command, advance } = harness(t);
  const host = {};
  let { data: state } = await send(handler(), { type: 'create' }, host);
  for (let i = 0; i < 90; i++) {
    const issued = await send(handler(), command('invite', state.room), host);
    assert.equal(issued.status, 200);
    state = issued.data;
  }
  const throttled = await send(handler(), command('invite', state.room), host);
  assert.equal(throttled.status, 429);
  assert.equal((await send(handler(), null, host)).data.room.revision, state.room.revision);
  for (let i = 0; i < 63; i++) assert.equal((await send(handler(), { type: 'create' })).status, 200);
  const full = await send(handler(), { type: 'create' });
  assert.equal(full.status, 503);
  assert.deepEqual(full.data, { error: 'capacity' });
  advance(30_000);
  assert.equal((await send(handler(), { type: 'create' })).status, 200);
});

test('restored room clocks survive polling and concurrent expiry commits only once', async t => {
  const { handler, send, command, advance, advanceConnected, redis } = harness(t);
  const host = {}, guest = {};
  const { data: opened } = await send(handler(), { type: 'create' }, host);
  await send(handler(), { type: 'join', invite: opened.invite }, guest);
  const { data: lobby } = await send(handler(), null, host);
  const { data: start } = await send(handler(), command('start', lobby.room), host);
  assert.equal(start.room.turnRemainingMs, 90_000);
  await advanceConnected(40_000, guest);
  const { data: restored } = await send(handler(), null, guest);
  assert.equal(restored.room.turnRemainingMs, 50_000);
  assert.equal(restored.room.revision, start.room.revision);
  await advanceConnected(50_000, guest);
  const polls = await Promise.all([send(handler(), null, host), send(handler(), null, guest)]);
  for (const { status, data } of polls) {
    assert.equal(status, 200);
    assert.equal(data.room.revision, start.room.revision + 1);
    assert.equal(data.room.turnRemainingMs, 90_000);
    assert.equal(data.room.match.state.phase, 'setup-settlement');
    assert.equal(data.room.match.state.actor, 1);
    assert.equal(data.room.match.journal.length, 2);
  }
  assert.ok(redis.conflicts > 0);
  const late = await send(handler(), command('move', start.room, { action: start.room.match.legal[0] }), host);
  assert.equal(late.status, 409);
  advance(12_000);
  const { data: after } = await send(handler(), null, guest);
  assert.equal(after.room.revision, start.room.revision + 1);
  assert.equal(after.room.turnRemainingMs, 78_000);
});

test('settings persist across handlers and cannot shrink below occupied seats', async t => {
  const { handler, send, command } = harness(t);
  const host = {}, guest = {}, second = {};
  const opened = await send(handler(), { type: 'create' }, host);
  const invited = await send(handler(), command('invite', opened.data.room), host);
  const join = { type: 'join', invite: invited.data.invite };
  await send(handler(), join, guest);
  const joined = await send(handler(), join, second);
  const settings = { maxPlayers: 2, turnSeconds: 45, victoryPoints: 12, discardLimit: 8, playerTrades: false, seed: 42, mode: 'classic' };
  const rejected = await send(handler(), command('configure', joined.data.room, { settings }), host);
  assert.equal(rejected.status, 409);
  const changed = await send(handler(), command('configure', joined.data.room, { settings: { ...settings, maxPlayers: 3 } }), host);
  assert.equal(changed.status, 200);
  const resumed = await send(handler(), null, guest);
  assert.deepEqual(resumed.data.room.settings, { ...settings, maxPlayers: 3 });
  const started = await send(handler(), command('start', changed.data.room), host);
  assert.equal(started.status, 200);
  assert.equal(started.data.room.turnRemainingMs, 45000);
  assert.deepEqual((await send(handler(), null, second)).data.room.settings, { ...settings, maxPlayers: 3 });
});

test('legacy snapshots use defaults and malformed persisted settings fail closed', async t => {
  const { handler, send, command, redis, key } = harness(t);
  const host = {}, guest = {};
  const opened = await send(handler(), { type: 'create' }, host);
  const roomKey = [...redis.records.keys()].find(name => name.includes(':room:'));
  function editSnapshot(edit) {
    const record = redis.records.get(roomKey);
    const bytes = Buffer.from(record.value.slice(3), 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(roomKey));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const snapshot = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
    edit(snapshot.room);
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    cipher.setAAD(Buffer.from(roomKey));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(snapshot)), cipher.final()]);
    record.value = 'v1.' + Buffer.concat([nonce, cipher.getAuthTag(), encrypted]).toString('base64url');
  }
  editSnapshot(room => { delete room.settings; });
  const legacy = await send(handler(), null, host);
  assert.deepEqual(legacy.data.room.settings, { maxPlayers: 4, turnSeconds: 90, victoryPoints: 10, discardLimit: 7, playerTrades: true, seed: null, mode: 'classic' });
  editSnapshot(room => { const { mode, ...settings } = opened.data.room.settings; room.settings = settings; });
  assert.equal((await send(handler(), null, host)).data.room.settings.mode, 'classic');
  editSnapshot(room => { room.settings.mode = 'invalid'; });
  assert.equal((await send(handler(), null, host)).status, 503);
  editSnapshot(room => { delete room.settings; });
  await send(handler(), { type: 'join', invite: opened.data.invite }, guest);
  const lobby = await send(handler(), null, host);
  const started = await send(handler(), command('start', lobby.data.room), host);
  editSnapshot(room => { delete room.settings; });
  assert.equal((await send(handler(), null, guest)).status, 200);
  editSnapshot(room => { room.settings = { maxPlayers: 99 }; });
  const invalid = await send(handler(), null, host);
  assert.equal(invalid.status, 503);
  assert.deepEqual(invalid.data, { error: 'server_error' });
  assert.equal(started.status, 200);
});
