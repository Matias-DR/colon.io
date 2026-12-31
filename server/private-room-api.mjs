import { timingSafeEqual } from 'node:crypto';
import { PrivateRoomStore } from './private-room-store.mjs';
import { turnKey } from '../prototype/coast-turn.mjs';
import { validSettings } from '../prototype/coast-settings.mjs';

export const roomApiPath = '/api/v1/private-room';
const maxBody = 4096;
const minute = 60_000;
export const roomSecurityHeaders = Object.freeze({
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
});

export async function handlePrivateRoomRequest(request, { origin, repository, matchFactory, readBody } = {}) {
  if (typeof matchFactory !== 'function' || typeof repository?.run !== 'function') {
    throw new TypeError('matchFactory and repository.run are required');
  }
  const configuredOrigin = new URL(origin);
  if (configuredOrigin.origin !== origin || !['https:', 'http:'].includes(configuredOrigin.protocol)) {
    throw new TypeError('origin must be an exact HTTP origin');
  }
  const headers = new Headers(request.headers);
  const method = request.method;
  const fail = (status, error, extra = {}) => json(status, { error }, extra);
  let url;
  try { url = new URL(request.url, origin); } catch { return fail(400, 'invalid_request'); }

  if (url.origin !== origin || headers.get('host') !== configuredOrigin.host || url.pathname !== roomApiPath) {
    return fail(400, 'invalid_request', { Connection: 'close' });
  }
  if (url.search) return fail(400, 'invalid_request', { Connection: 'close' });
  const sender = headers.get('origin');
  const site = headers.get('sec-fetch-site');
  if ((site !== null && site !== 'same-origin') || (sender !== null && sender !== origin)
    || (method === 'POST' && sender !== origin)) return fail(403, 'forbidden', { Connection: 'close' });
  if (method !== 'GET' && method !== 'POST') return fail(404, 'invalid_request', { Connection: 'close' });

  const cookieName = configuredOrigin.protocol === 'https:' ? '__Host-riskon_room' : 'riskon_room';
  const token = parseCookie(headers.get('cookie'), cookieName);
  if (method === 'GET') {
    const result = await repository.run({ token, csrf: null, body: null }, store => {
      const member = store.member(token);
      if (!member) return { status: 200, body: { room: null } };
      // Presence is shared by the room, not a move or a revision change.
      member.room.lastPoll = store.now();
      const changed = store.syncTurn(member.room);
      return { status: 200, body: { room: store.view(member.room, member.session), csrf: member.session.csrf },
        ...(changed ? { changedRoomId: member.room.id } : {}) };
    });
    return json(result.status, result.body);
  }

  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers.get('content-type') ?? '')) {
    return fail(415, 'invalid_request', { Connection: 'close' });
  }
  if (Number(headers.get('content-length')) > maxBody) return fail(413, 'invalid_request', { Connection: 'close' });
  let raw;
  try { raw = readBody ? await readBody(maxBody) : await readRequestBody(request, maxBody); }
  catch { return fail(400, 'invalid_request'); }
  if (raw === null) return fail(413, 'invalid_request', { Connection: 'close' });
  let body;
  try { body = JSON.parse(raw); } catch { return fail(400, 'invalid_request'); }
  if (!record(body) || typeof body.type !== 'string') return fail(400, 'invalid_request');

  const input = { token, csrf: headers.get('x-riskon-csrf'), body };
  const result = await repository.run(input, store => transition(store, input, matchFactory));
  const extra = {};
  if (Object.hasOwn(result, 'cookie')) {
    extra['Set-Cookie'] = makeCookie(cookieName, result.cookie, configuredOrigin.protocol === 'https:', result.cookie === null);
  }
  return json(result.status, result.body, extra);
}

export function roomRateScope(store, input) {
  const { token, csrf, body } = input;
  if (body === null) {
    const member = store.member(token);
    return member ? { key: `read:${member.session.id}`, limit: 180 } : null;
  }
  if (body.type === 'create' || body.type === 'join') return { key: body.type, limit: 120 };
  const member = store.member(token);
  return member && validCsrf(csrf, member.session.csrf)
    ? { key: `write:${member.session.id}`, limit: 90 }
    : null;
}

export function createMemoryRoomRepository({ now = Date.now } = {}) {
  const store = new PrivateRoomStore(now);
  const buckets = new Map();
  return {
    run(input, transitionFn) {
      const scope = roomRateScope(store, input);
      if (scope && !allowed(buckets, scope.key, scope.limit, now())) return { status: 429, body: { error: 'rate_limited' } };
      return transitionFn(store);
    },
    sweep() {
      store.sweep();
      const time = now();
      for (const [key, bucket] of buckets) if (time - bucket.start >= minute) buckets.delete(key);
    },
  };
}

function transition(store, { token, csrf, body }, matchFactory) {
  const fail = (status, error) => ({ status, body: { error } });
  const serveRoom = (status, room, session, data = {}, extra = {}) => ({
    status, body: { room: store.view(room, session), csrf: session.csrf, ...data }, ...extra,
  });
  // This callback is synchronous: no yield may split membership/version checks from mutation.
  const member = store.member(token);
  if (body.type === 'create' || body.type === 'join') {
    const keys = body.type === 'create' ? ['type'] : ['type', 'invite'];
    if (Object.hasOwn(body, 'nickname')) keys.push('nickname');
    if (!exactKeys(body, keys)) return fail(400, 'invalid_request');
    const { nickname = '' } = body;
    if (typeof nickname !== 'string' || nickname.length > 20 || /[\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(nickname)) {
      return fail(400, 'invalid_nickname');
    }
    let result;
    if (body.type === 'create') {
      if (member) return fail(409, 'action_unavailable');
      result = store.create(nickname);
      if (!result) return fail(503, 'capacity');
    } else {
      if (typeof body.invite !== 'string') return fail(400, 'invalid_request');
      if (member || !/^[A-Za-z0-9_-]{24}$/.test(body.invite)) return fail(404, 'invite_unavailable');
      result = store.join(body.invite, nickname);
      if (!result) return fail(404, 'invite_unavailable');
    }
    const data = body.type === 'create' ? { invite: store.invite(result.room) } : {};
    return serveRoom(200, result.room, result.session, data, { cookie: result.token, changedRoomId: result.room.id });
  }

  if (!member || !validCsrf(csrf, member.session.csrf)) return fail(403, 'forbidden');
  const { room, session } = member;
  if (!validMutation(body)) return fail(400, 'invalid_request');
  if (body.roomId !== room.id) return fail(409, 'stale_room');
  if (store.syncTurn(room)) return { ...fail(409, 'stale_room'), changedRoomId: room.id };
  if (body.revision !== room.revision) return fail(409, 'stale_room');
  switch (body.type) {
    case 'invite': {
      if (room.host !== session.id || room.status !== 'lobby') return fail(403, 'forbidden');
      if (room.members.length >= room.settings.maxPlayers) return fail(409, 'action_unavailable');
      const invite = store.invite(room);
      return serveRoom(200, room, session, { invite }, { changedRoomId: room.id });
    }
    case 'configure': {
      if (room.host !== session.id) return fail(403, 'forbidden');
      if (room.status !== 'lobby' || body.settings.maxPlayers < room.members.length) return fail(409, 'action_unavailable');
      room.settings = { ...body.settings };
      break;
    }
    case 'start': {
      if (room.host !== session.id) return fail(403, 'forbidden');
      if (room.status !== 'lobby' || room.members.length < 2) return fail(409, 'action_unavailable');
      let match;
      try {
        const settings = { ...room.settings };
        match = matchFactory({ players: room.members.length, settings, ...(settings.seed !== null ? { seed: settings.seed } : {}) });
      }
      catch { return fail(500, 'server_error'); }
      if (typeof match?.view !== 'function' || typeof match?.act !== 'function') return fail(500, 'server_error');
      room.match = match;
      room.status = 'match';
      store.updateTurn(room, null);
      store.revokeInvite(room);
      break;
    }
    case 'move': {
      const previous = turnKey(room.match?.view(null).state);
      if (room.status !== 'match' || room.match.act(session.seat, body.action) !== true) return fail(409, 'action_unavailable');
      store.updateTurn(room, previous);
      break;
    }
    case 'leave':
      if (session.id === room.host && !body.individual) store.removeRoom(room);
      else store.removeMember(room, session);
      return { status: 200, body: { room: null }, cookie: null, changedRoomId: room.id };
  }
  store.touch(room);
  return serveRoom(200, room, session, {}, { changedRoomId: room.id });
}

function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...roomSecurityHeaders, 'Content-Type': 'application/json; charset=utf-8', ...extra } });
}

function makeCookie(name, value, secure, clear = false) {
  return `${name}=${value ?? ''}; Path=${secure ? '/' : roomApiPath}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}${clear ? '; Max-Age=0' : ''}`;
}

function parseCookie(header, name) {
  let value;
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index < 0 || part.slice(0, index).trim() !== name) continue;
    if (value !== undefined) return null;
    value = part.slice(index + 1).trim();
  }
  return value;
}

async function readRequestBody(request, limit) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}

function validCsrf(value, expected) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)
    && timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

const record = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const exactKeys = (value, keys) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
function validMutation(body) {
  if (!Number.isSafeInteger(body.revision) || body.revision < 0 || typeof body.roomId !== 'string'
    || !/^[A-Za-z0-9_-]{22}$/.test(body.roomId)) return false;
  const keys = ['type', 'roomId', 'revision'];
  if (body.type === 'move') return exactKeys(body, [...keys, 'action']) && record(body.action);
  if (body.type === 'leave' && body.individual === true) return exactKeys(body, [...keys, 'individual']);
  if (body.type === 'configure') return exactKeys(body, [...keys, 'settings']) && validSettings(body.settings);
  return ['invite', 'start', 'leave'].includes(body.type) && exactKeys(body, keys);
}

function allowed(buckets, key, limit, time) {
  let bucket = buckets.get(key);
  if (!bucket || time - bucket.start >= minute) {
    bucket = { start: time, count: 0 };
    buckets.set(key, bucket);
  }
  if (bucket.count >= limit) return false;
  bucket.count++;
  return true;
}
