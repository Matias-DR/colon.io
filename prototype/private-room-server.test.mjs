import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import { startPrivateRoomServer } from '../server/private-room-server.mjs';
import { createMemoryRoomRepository, handlePrivateRoomRequest } from '../server/private-room-api.mjs';
import { createOnlineMatch, restoreOnlineMatch } from '../server/coast-match.mjs';
import { createMatch } from './coast-rules.mjs';
import { randomStream } from './coast-shared.mjs';
import { POLICIES, runMatch } from '../scripts/coast-balance.mjs';

const matchFactory = ({ players }) => {
  let turn = 0;
  return {
    view(seat) { return { seed: 7, state: { actor: turn % players, resources: [seat] }, legal: turn % players === seat ? [{ type: 'pass' }] : [], journal: [] }; },
    act(seat) { if (seat !== turn % players) return false; turn++; return true; },
  };
};

test('preview rejects a trailing slash in COLONYWAR_PUBLIC_ORIGIN before opening a listener', () => {
  const child = spawnSync(process.execPath, ['server/serve.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: { COLONYWAR_PUBLIC_ORIGIN: 'https://rooms.example.test/', RISKON_PORT: '0', RISKON_WEB_ROOT: 'server' },
    encoding: 'utf8', timeout: 10_000,
  });
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.equal(child.stdout, '');
  assert.equal(child.stderr.trim(), 'publicOrigin must be an exact HTTPS origin, with no path');
});

test('shared Web Request handler creates a room with the cloud origin and security headers', async () => {
  const origin = 'https://rooms.example.test';
  const response = await handlePrivateRoomRequest(new Request(`${origin}/api/v1/private-room`, {
    method: 'POST', headers: { origin, host: 'rooms.example.test', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'create' }),
  }), { origin, repository: createMemoryRoomRepository(), matchFactory });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.match(response.headers.get('set-cookie'), /^__Host-riskon_room=.*; Path=\//);
  assert.equal((await response.json()).room.status, 'lobby');
});

test('shared handler keeps cloud writes same-origin and bounds streaming request bodies', async () => {
  const origin = 'https://rooms.example.test';
  const options = { origin, repository: createMemoryRoomRepository(), matchFactory };
  const wrongOrigin = await handlePrivateRoomRequest(new Request(`${origin}/api/v1/private-room`, {
    method: 'POST', headers: { origin: 'https://attacker.invalid', host: 'rooms.example.test', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'create' }),
  }), options);
  assert.equal(wrongOrigin.status, 403);
  const oversized = await handlePrivateRoomRequest(new Request(`${origin}/api/v1/private-room`, {
    method: 'POST', headers: { origin, host: 'rooms.example.test', 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'create', extra: 'x'.repeat(5000) }),
  }), options);
  assert.equal(oversized.status, 413);
});

// Node fetch supplies its own Host header. Exercise the proxy contract with an explicit HTTP Host.
function requestThroughProxy(upstream, options) {
  return new Promise((resolve, reject) => {
    const req = httpRequest(upstream, { method: options.method, headers: options.headers }, async response => {
      try {
        const chunks = [];
        for await (const chunk of response) chunks.push(chunk);
        resolve(new Response(Buffer.concat(chunks), { status: response.statusCode, headers: response.headers }));
      } catch (error) { reject(error); }
    });
    req.on('error', reject);
    req.end(options.body);
  });
}

async function harness(options = {}) {
  const server = await startPrivateRoomServer({ matchFactory, ...options });
  const origin = server.origin;
  const close = server.close;
  const makeClient = () => ({ cookie: '', csrf: '', room: null, async request(path = '/api/v1/private-room', body, method = body ? 'POST' : 'GET', headers = {}) {
    const transmit = headers.host ? requestThroughProxy : fetch;
    const response = await transmit(origin + path, { method, headers: { ...(body ? { 'content-type': 'application/json', origin, 'x-riskon-csrf': this.csrf } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers }, body: body && JSON.stringify(body) });
    const setCookie = response.headers.get('set-cookie'); if (setCookie) this.cookie = setCookie.split(';')[0];
    const data = await response.json(); if (data.csrf) this.csrf = data.csrf; if ('room' in data) this.room = data.room;
    return { response, data };
  } });
  return { origin, close, makeClient };
}

// Send complete games through the real room endpoint with isolated cookies.
// Only the test clock and random source are controlled; no seats are simulated on the server.
for (const mode of ['classic', 'conquest']) for (const players of [2, 3, 4]) {
  test(`${mode}: ${players} HTTP players reach the same winner after reconnects`, async t => {
    const seed = 0, commands = [];
    const replay = runMatch({ seed, mode, policies:POLICIES.slice(0,players),
      create(board, options) {
        const game = createMatch(board, options);
        return { ...game, act(action, seat) {
          commands.push({ seat, action });
          return game.act(action, seat);
        }};
      },
    });
    assert.equal(replay.status, 'finished');
    let now = 1000;
    const h = await harness({ now:()=>now, matchFactory(options) {
      const random = randomStream('match:'+seed);
      let online = createOnlineMatch({ ...options, random });
      return {
        view: seat => online.view(seat),
        act(seat, action) {
          if (!online.act(seat,action)) return false;
          if (['attack','siege','end'].includes(action.type)) {
            online = restoreOnlineMatch(JSON.parse(JSON.stringify(online.checkpoint())), {random, settings:options.settings});
          }
          return true;
        },
      };
    }});
    t.after(h.close);
    const clients = Array.from({length:players}, h.makeClient);
    const [host, ...guests] = clients;
    const {data:{invite}} = await host.request(undefined,{type:'create'});
    assert.equal(host.room.settings.mode, 'conquest');
    for (const guest of guests) await guest.request(undefined,{type:'join',invite});
    await host.request();
    const roomId = host.room.id;
    await host.request(undefined,{type:'configure',roomId,revision:host.room.revision,
      settings:{...host.room.settings,mode,seed}});
    await host.request(undefined,{type:'start',roomId,revision:host.room.revision});
    let revision = host.room.revision, retried = false;
    for (const {seat,action} of commands) {
      now += 1000;
      const body = {type:'move',roomId,revision,action};
      const {response,data} = await clients[seat].request(undefined,body);
      assert.equal(response.status,200,JSON.stringify({seat,action,revision,error:data.error}));
      revision = data.room.revision;
      if (!retried && action.type==='attack') {
        const retry = await clients[seat].request(undefined,body);
        assert.equal(retry.response.status,409);
        assert.equal(retry.data.error,'stale_room');
        await clients[seat].request();
        assert.deepEqual(clients[seat].room.match,data.room.match);
        retried=true;
      }
    }
    assert.equal(retried,mode==='conquest');
    for (const [seat,client] of clients.entries()) {
      await client.request();
      const {state} = client.room.match;
      assert.equal(state.phase,'finished');
      assert.equal(state.winner,replay.winner);
      assert.equal(Boolean(state.military),mode==='conquest');
      assert.deepEqual(state.players.filter(p=>p.resources).map(p=>p.id),[seat]);
    }
    now += 30 * 60_000;
    assert.deepEqual((await host.request()).data, { room: null });
  });
}

test('private room lifecycle: rotate a shared code, admit distinct guests, lock on start and play', async t => {
  const h = await harness({ now: () => 1000 }); t.after(h.close);
  const host = h.makeClient();
  let { response, data } = await host.request(undefined, { type: 'create' });
  assert.equal(response.status, 200); assert.equal(data.room.status, 'lobby'); assert.equal(data.room.playerCount, 1);
  assert.match(data.invite, /^[A-Za-z0-9_-]{24}$/);
  assert.equal(data.room.inviteRevision, data.room.revision);
  const alone = await host.request(undefined, { type: 'start', roomId: data.room.id, revision: data.room.revision });
  assert.equal(alone.response.status, 409);
  assert.deepEqual(alone.data, { error: 'action_unavailable' });
  assert.deepEqual((await host.request()).data.room, data.room);
  assert.equal(Object.hasOwn((await host.request()).data, 'invite'), false);
  const rotated = await host.request(undefined, { type: 'invite', roomId: data.room.id, revision: data.room.revision });
  assert.equal(rotated.response.status, 200);
  assert.notEqual(rotated.data.invite, data.invite);
  const guest = h.makeClient();
  const rejectedOld = await guest.request(undefined, { type: 'join', invite: data.invite });
  assert.equal(rejectedOld.response.status, 404); assert.deepEqual(rejectedOld.data, { error: 'invite_unavailable' });
  const joined = await guest.request(undefined, { type: 'join', invite: rotated.data.invite });
  assert.equal(joined.response.status, 200); assert.equal(joined.data.room.playerCount, 2);
  const join = client => client.request(undefined, { type: 'join', invite: rotated.data.invite });
  const duplicate = await join(guest);
  assert.equal(duplicate.response.status, 404);
  assert.deepEqual(duplicate.data, { error: 'invite_unavailable' });
  const second = await join(h.makeClient());
  assert.equal(second.response.status, 200);
  assert.equal(second.data.room.playerCount, 3);
  assert.equal(second.data.room.seat, 2);
  assert.equal(second.data.room.inviteRevision, null);
  assert.notEqual(second.data.csrf, joined.data.csrf);
  const { data: lobby } = await host.request();
  assert.equal(lobby.room.inviteRevision, rotated.data.room.inviteRevision);
  const started = await host.request(undefined, { type: 'start', roomId: lobby.room.id, revision: lobby.room.revision });
  assert.equal(started.response.status, 200); assert.equal(started.data.room.status, 'match');
  assert.equal(started.data.room.inviteRevision, null);
  const late = await join(h.makeClient());
  assert.equal(late.response.status, 404);
  assert.deepEqual(late.data, { error: 'invite_unavailable' });
  assert.equal(started.data.room.match.legal.length, 1);
  const move = await host.request(undefined, { type: 'move', roomId: joined.data.room.id, revision: started.data.room.revision, action: { type: 'pass' } });
  assert.equal(move.response.status, 200);
  const oldSeat = { ...guest };
  const left = await guest.request(undefined, { type: 'leave', roomId: move.data.room.id, revision: move.data.room.revision });
  assert.equal(left.response.status, 200); assert.equal(left.data.room, null);
  assert.deepEqual((await oldSeat.request()).data, { room: null });
  assert.equal((await host.request()).data.room.id, move.data.room.id);
});

test('rejects invalid origin, CSRF, stale and cross-room writes without applying a move twice', async t => {
  const h = await harness(); t.after(h.close); const a = h.makeClient(), b = h.makeClient();
  const created = await a.request(undefined, { type: 'create' });
  const isolated = h.makeClient(); const otherRoom = await isolated.request(undefined, { type: 'create' });
  const invite = await a.request(undefined, { type: 'invite', roomId: created.data.room.id, revision: created.data.room.revision });
  const joined = await b.request(undefined, { type: 'join', invite: invite.data.invite });
  const start = await a.request(undefined, { type: 'start', roomId: joined.data.room.id, revision: joined.data.room.revision });
  const wrongOrigin = await a.request(undefined, { type: 'move', roomId: start.data.room.id, revision: start.data.room.revision, action: { type: 'pass' } }, 'POST', { origin: 'https://attacker.invalid' });
  assert.equal(wrongOrigin.response.status, 403);
  const wrongCsrf = await fetch(h.origin + '/api/v1/private-room', { method: 'POST', headers: { origin: h.origin, cookie: a.cookie, 'content-type': 'application/json', 'x-riskon-csrf': 'wrong' }, body: JSON.stringify({ type: 'move', roomId: start.data.room.id, revision: start.data.room.revision, action: { type: 'pass' } }) });
  assert.equal(wrongCsrf.status, 403);
  const wrongRoom = await a.request(undefined, { type: 'move', roomId: otherRoom.data.room.id, revision: otherRoom.data.room.revision, action: { type: 'pass' } });
  assert.equal(wrongRoom.response.status, 409);
  const writes = await Promise.all([1, 2].map(() => a.request(undefined, { type: 'move', roomId: start.data.room.id, revision: start.data.room.revision, action: { type: 'pass' } })));
  assert.deepEqual(writes.map(result => result.response.status).sort(), [200, 409]);
  assert.equal(writes.find(result => result.response.status === 409).data.error, 'stale_room');
});

for (const phase of ['lobby', 'match']) {
  test(`a ${phase} expires after 30 seconds without any connected player`, async t => {
    let now = 1000;
    const h = await harness({ now: () => now, matchFactory: createOnlineMatch });
    t.after(h.close);
    const host = h.makeClient(), guest = h.makeClient();
    const { data: opened } = await host.request(undefined, { type: 'create' });
    await guest.request(undefined, { type: 'join', invite: opened.invite });
    const roomId = guest.room.id;
    if (phase === 'match') await host.request(undefined, { type: 'start', roomId, revision: guest.room.revision });
    const revision = (await guest.request()).data.room.revision;
    now += 29_999;
    assert.equal((await guest.request()).data.room.revision, revision);
    now += 29_999;
    assert.equal((await host.request()).data.room.id, roomId);
    now += 30_000;
    assert.deepEqual((await host.request()).data, { room: null });
    assert.deepEqual((await guest.request()).data, { room: null });
    assert.equal((await h.makeClient().request(undefined, { type: 'join', invite: opened.invite })).response.status, 404);
  });
}

test('one connected player keeps the match and all seats past the lobby age limit', async t => {
  let now = 1000;
  const h = await harness({ now: () => now });
  t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient();
  const { data: opened } = await host.request(undefined, { type: 'create' });
  await guest.request(undefined, { type: 'join', invite: opened.invite });
  const roomId = guest.room.id;
  await host.request(undefined, { type: 'start', roomId, revision: guest.room.revision });
  const start = now;
  for (const minutes of [15, 30, 481]) {
    while (now + 25_000 < start + minutes * 60_000) {
      now += 25_000;
      assert.equal((await guest.request()).data.room?.id, roomId);
    }
    now = start + minutes * 60_000;
    await h.makeClient().request(undefined, { type: 'create' });
    for (const [seat, client] of [host, guest].entries()) {
      const { response, data } = await client.request();
      assert.equal(response.status, 200);
      assert.equal(data.room?.id, roomId, 'minutes since start: ' + minutes);
      assert.equal(data.room.seat, seat);
    }
  }
  const move = await host.request(undefined, { type: 'move', roomId, revision: host.room.revision, action: { type: 'pass' } });
  assert.equal(move.response.status, 200);
  assert.equal((await host.request()).data.room.revision, move.data.room.revision);
});

test('polling does not renew lobby life; bounds and security headers are enforced', async t => {
  let now = 1000; const h = await harness({ now: () => now }); t.after(h.close); const c = h.makeClient();
  const created = await c.request(undefined, { type: 'create' });
  assert.equal(created.response.headers.get('cache-control'), 'no-store');
  assert.equal(created.response.headers.get('x-content-type-options'), 'nosniff');
  assert.match(created.response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const cookie = created.response.headers.get('set-cookie'); assert.match(cookie, /HttpOnly/); assert.match(cookie, /SameSite=Strict/); assert.doesNotMatch(cookie, /; Secure/);
  for (let i = 1; i < 90; i++) {
    now += 20_000;
    assert.equal((await c.request()).data.room.revision, created.data.room.revision);
  }
  now += 20_000;
  const expired = await c.request(); assert.equal(expired.data.room, null);
  const huge = await fetch(h.origin + '/api/v1/private-room', { method: 'POST', headers: { origin: h.origin, 'content-type': 'application/json' }, body: JSON.stringify({ x: 'x'.repeat(70000) }) });
  assert.equal(huge.status, 413);
  const unsupported = await fetch(h.origin + '/api/v1/private-room', { method: 'POST', headers: { origin: h.origin, 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(unsupported.status, 415);
  const malformed = await fetch(h.origin + '/api/v1/private-room', { method: 'POST', headers: { origin: h.origin, 'content-type': 'application/json' }, body: '{"type":"create","extra":true}' });
  assert.equal(malformed.status, 400);
});

test('HTTPS public-origin mode emits a secure host cookie; invitation expiry is uniform', async t => {
  const h = await harness({ publicOrigin: 'https://rooms.example.test' }); t.after(h.close); const c = h.makeClient();
  const expected = { origin: 'https://rooms.example.test', host: 'rooms.example.test' };
  const spoof = await c.request(undefined, { type: 'create' }, 'POST', { origin: expected.origin, 'x-forwarded-host': expected.host });
  assert.equal(spoof.response.status, 400);
  const created = await c.request(undefined, { type: 'create' }, 'POST', expected);
  assert.equal(created.response.status, 200);
  assert.match(created.response.headers.get('set-cookie'), /^__Host-riskon_room=.*; Path=\/; HttpOnly; SameSite=Strict; Secure$/);
  const invited = await c.request(undefined, { type: 'invite', roomId: created.data.room.id, revision: created.data.room.revision }, 'POST', expected);
  const missing = h.makeClient();
  const invalid = await missing.request(undefined, { type: 'join', invite: 'AAAAAAAAAAAAAAAAAAAAAAAA' }, 'POST', expected);
  assert.equal(invalid.response.status, 404); assert.deepEqual(invalid.data, { error: 'invite_unavailable' });
  assert.match(invited.data.invite, /^[A-Za-z0-9_-]{24}$/);
});

test('an active room retains every seat and refuses cross-origin reads', async t => {
  let clock = 1000;
  const h = await harness({ now: () => clock }); t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient();
  const send = (client, type, room, extra) => client.request(undefined, { type, roomId: room.id, revision: room.revision, ...extra });
  const { data: opened } = await host.request(undefined, { type: 'create' });
  const { data: invited } = await send(host, 'invite', opened.room);
  const { data: joined } = await guest.request(undefined, { type: 'join', invite: invited.invite });
  const { data: started } = await send(host, 'start', joined.room);
  const read = await guest.request(undefined, undefined, 'GET', { 'sec-fetch-site': 'same-site', origin: 'https://sibling.example.test' });
  assert.equal(read.response.status, 403);
  assert.deepEqual(read.data, { error: 'forbidden' });
  clock += 25_000;
  const { data: moved } = await send(host, 'move', started.room, { action: { type: 'pass' } });
  clock += 25_000;
  const { data: resumed } = await guest.request();
  assert.equal(resumed.room.revision, moved.room.revision);
  assert.equal(resumed.room.seat, 1);
  assert.equal(resumed.room.match.state.actor, 1);
});

test('a failed start leaves the lobby and outstanding invitation unchanged', async t => {
  const h = await harness({ now: () => 1000, matchFactory() { throw new Error('Fixture rejected start'); } }); t.after(h.close);
  const host = h.makeClient(), first = h.makeClient(), second = h.makeClient();
  const send = (type, room) => host.request(undefined, { type, roomId: room.id, revision: room.revision });
  const { data: opened } = await host.request(undefined, { type: 'create' });
  const { data: firstInvite } = await send('invite', opened.room);
  const { data: joined } = await first.request(undefined, { type: 'join', invite: firstInvite.invite });
  const { data: secondInvite } = await send('invite', joined.room);
  const stopped = await send('start', secondInvite.room);
  assert.equal(stopped.response.status, 500);
  assert.deepEqual(stopped.data, { error: 'server_error' });
  assert.deepEqual((await host.request()).data.room, secondInvite.room);
  const next = await second.request(undefined, { type: 'join', invite: secondInvite.invite });
  assert.equal(next.response.status, 200);
  assert.equal(next.data.room.playerCount, 3);
});

test('turn clock spans setup placement and rejects a late move after automatic completion', async t => {
  const { createOnlineMatch } = await import('../server/coast-match.mjs');
  let clock = 1000;
  const h = await harness({ now: () => clock, matchFactory: ({ players }) => createOnlineMatch({ players, seed: 'turn-clock', random: () => 0 }) });
  t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient();
  const send = (client, type, room, extra) => client.request(undefined, { type, roomId: room.id, revision: room.revision, ...extra });
  const { data: opened } = await host.request(undefined, { type: 'create' });
  await guest.request(undefined, { type: 'join', invite: opened.invite });
  const { data: lobby } = await host.request();
  const { data: start } = await send(host, 'start', lobby.room);
  assert.equal(start.room.turnRemainingMs, 90_000);
  async function advanceConnected(ms) {
    while (ms > 20_000) {
      clock += 20_000;
      await guest.request();
      ms -= 20_000;
    }
    clock += ms;
  }
  await advanceConnected(30_000);
  const { data: placement } = await send(host, 'move', start.room, { action: start.room.match.legal[0] });
  assert.equal(placement.room.turnRemainingMs, 60_000);
  await advanceConnected(60_000);
  const late = await send(host, 'move', placement.room, { action: placement.room.match.legal[0] });
  assert.equal(late.response.status, 409);
  assert.equal(late.data.error, 'stale_room');
  const { data: resumed } = await guest.request();
  assert.equal(resumed.room.match.state.actor, 1);
  assert.equal(resumed.room.turnRemainingMs, 90_000);
  assert.equal(resumed.room.revision, placement.room.revision + 1);
  clock += 10_000;
  const { data: again } = await host.request();
  assert.equal(again.room.turnRemainingMs, 80_000);
  assert.equal(again.room.revision, resumed.room.revision);
  await advanceConnected(79_999);
  const { data: lastMoment } = await guest.request();
  assert.equal(lastMoment.room.turnRemainingMs, 1);
  assert.equal(lastMoment.room.revision, resumed.room.revision);
  clock++;
  const polls = await Promise.all([host.request(), guest.request()]);
  for (const { response, data } of polls) {
    assert.equal(response.status, 200);
    assert.equal(data.room.revision, resumed.room.revision + 1);
    assert.equal(data.room.turnRemainingMs, 90_000);
    // Reverse setup order gives this same seat a second placement.
    assert.equal(data.room.match.state.actor, 1);
    assert.equal(data.room.match.state.phase, 'setup-settlement');
    assert.deepEqual(data.room.match.journal.slice(-2).map(event => event.a.type), ['settlement', 'road']);
  }
});

test('host configures a full lobby snapshot with revision and capacity guards', async t => {
  const h = await harness(); t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient(), third = h.makeClient();
  const opened = await host.request(undefined, { type: 'create' });
  const defaults = { maxPlayers: 4, turnSeconds: 90, victoryPoints: 10, discardLimit: 7, playerTrades: true, seed: null, mode: 'conquest' };
  assert.deepEqual(opened.data.room.settings, defaults);
  const command = (type, room, extra = {}) => ({ type, roomId: room.id, revision: room.revision, ...extra });
  const settings = { ...defaults, maxPlayers: 2, turnSeconds: 15, seed: 0 };
  const config = await host.request(undefined, command('configure', opened.data.room, { settings }));
  assert.equal(config.response.status, 200);
  assert.deepEqual(config.data.room.settings, settings);
  assert.equal(config.data.room.revision, opened.data.room.revision + 1);
  const joined = await guest.request(undefined, { type: 'join', invite: opened.data.invite });
  assert.equal(joined.response.status, 200);
  assert.deepEqual(joined.data.room.settings, settings);
  assert.equal((await third.request(undefined, { type: 'join', invite: opened.data.invite })).response.status, 404);
  const denied = await guest.request(undefined, command('configure', joined.data.room, { settings: defaults }));
  assert.equal(denied.response.status, 403);
  assert.equal((await host.request(undefined, command('configure', opened.data.room, { settings: defaults }))).response.status, 409);
  for (const invalid of [null, {}, { ...settings, maxPlayers: 1 }, { ...settings, turnSeconds: 14 },
    { ...settings, victoryPoints: 16 }, { ...settings, discardLimit: 2 }, { ...settings, playerTrades: 1 },
    { ...settings, seed: -1 }, { ...settings, seed: 4294967296 }, { ...settings, extra: true }]) {
    assert.equal((await host.request(undefined, command('configure', joined.data.room, { settings: invalid }))).response.status, 400);
  }
  const started = await host.request(undefined, command('start', joined.data.room));
  assert.equal(started.response.status, 200);
  assert.equal((await host.request(undefined, command('configure', started.data.room, { settings: defaults }))).response.status, 409);
});

test('mode is host-selected in the lobby and frozen when the match starts', async t => {
  const h = await harness(); t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient();
  const opened = await host.request(undefined, { type: 'create' });
  assert.equal(opened.data.room.settings.mode, 'conquest');
  const joined = await guest.request(undefined, { type: 'join', invite: opened.data.invite });
  const command = (type, room, extra = {}) => ({ type, roomId: room.id, revision: room.revision, ...extra });
  const room = joined.data.room;
  const settings = { ...room.settings, mode: 'classic' };
  assert.equal((await guest.request(undefined, command('configure', room, { settings }))).response.status, 403);
  assert.equal((await host.request(undefined, command('configure', room, { settings: { ...settings, mode: 'other' } }))).response.status, 400);
  const changed = await host.request(undefined, command('configure', room, { settings }));
  assert.equal(changed.response.status, 200);
  const started = await host.request(undefined, command('start', changed.data.room));
  assert.equal(started.response.status, 200);
  assert.equal(started.data.room.settings.mode, 'classic');
  assert.equal(Object.hasOwn(started.data.room.match.state, 'military'), false);
  assert.equal((await host.request(undefined, command('configure', started.data.room, {
    settings: { ...settings, mode: 'conquest' },
  }))).response.status, 409);
});

test('starting passes only the configured seed and settings to the match factory', async t => {
  const calls = [];
  const h = await harness({ now: () => 1000, matchFactory: options => {
    calls.push(options);
    return { view: () => ({ state: { turnNumber: 1 } }), act: () => false };
  } });
  t.after(h.close);
  const host = h.makeClient(), guest = h.makeClient();
  const opened = await host.request(undefined, { type: 'create' });
  await guest.request(undefined, { type: 'join', invite: opened.data.invite });
  const lobby = (await host.request()).data.room;
  const settings = { ...lobby.settings, turnSeconds: 23, seed: 0 };
  const configured = await host.request(undefined, { type: 'configure', roomId: lobby.id, revision: lobby.revision, settings });
  const started = await host.request(undefined, { type: 'start', roomId: lobby.id, revision: configured.data.room.revision });
  assert.equal(started.data.room.turnRemainingMs, 23000);
  assert.deepEqual(calls, [{ players: 2, settings, seed: 0 }]);
});
