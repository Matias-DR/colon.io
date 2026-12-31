import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import { restoreOnlineMatch } from './coast-match.mjs';
import { roomRateScope } from './private-room-api.mjs';
import { PrivateRoomStore, ROOM_LIMIT, ROOM_MAX_AGE_MS, roomCredentialDigest, roomExpiresAt } from './private-room-store.mjs';
import { commitRoom, takeRate } from './room-redis-scripts.mjs';
import { restoreSettings } from '../prototype/coast-settings.mjs';

const roomId = /^[A-Za-z0-9_-]{22}$/;
const seatToken = /^[A-Za-z0-9_-]{43}$/;
const inviteToken = /^[A-Za-z0-9_-]{24}$/;
const digest = /^[a-f0-9]{64}$/;
const envelopeLimit = 64 * 1024;
// Three guests may compete for the same lobby snapshot. Each winner takes one seat.
const maxJoinAttempts = 3;
const error = (status, code) => ({ status, body: { error: code } });

export function createUpstashRoomRepository({ redis, origin, key, now = Date.now }) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new TypeError('A 32-byte room encryption key is required');
  const secret = Buffer.from(key);
  const scope = createHmac('sha256', secret).update('riskon/private-room/v1\0' + origin).digest('hex').slice(0, 32);
  const prefix = `riskon:{${scope}}:`;
  const dataKey = id => prefix + 'room:' + id;
  const lookup = (kind, token) => prefix + kind + ':' + roomCredentialDigest(token);

  function seal(id, snapshot) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', secret, nonce, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(dataKey(id)));
    const bytes = Buffer.concat([cipher.update(JSON.stringify(snapshot), 'utf8'), cipher.final()]);
    const envelope = 'v1.' + Buffer.concat([nonce, cipher.getAuthTag(), bytes]).toString('base64url');
    if (envelope.length > envelopeLimit) throw new Error('Room snapshot exceeded its bound');
    return envelope;
  }

  function open(id, envelope) {
    if (typeof envelope !== 'string' || envelope.length > envelopeLimit || !/^v1\.[A-Za-z0-9_-]+$/.test(envelope)) {
      throw new Error('Invalid room envelope');
    }
    const bytes = Buffer.from(envelope.slice(3), 'base64url');
    if (bytes.length <= 28 || bytes.toString('base64url') !== envelope.slice(3)) throw new Error('Invalid room envelope');
    const decipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(0, 12), { authTagLength: 16 });
    decipher.setAAD(Buffer.from(dataKey(id)));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8'));
  }

  async function fetchKeys(keys) {
    if (!keys.length) return [];
    const values = keys.length === 1 ? [await redis.command(['GET', keys[0]])] : await redis.command(['MGET', ...keys]);
    if (!Array.isArray(values) || values.length !== keys.length
      || values.some(value => value !== null && typeof value !== 'string')) throw new Error('Invalid room storage response');
    return values;
  }

  async function allowed(rate) {
    if (!rate) return true;
    const result = await redis.command(['EVAL', takeRate, 1, prefix + 'rate:' + rate.key, rate.limit, 60_000]);
    if (result !== 0 && result !== 1) throw new Error('Invalid room limit response');
    return result === 1;
  }

  function pointers(snapshot, timestamp) {
    const index = new Map();
    if (!snapshot) return index;
    const { room, sessions } = snapshot;
    const expiry = roomExpiresAt(room, timestamp);
    for (const session of sessions) {
      if (!session.left) index.set(prefix + 'seat:' + session.id, expiry);
    }
    if (room.invite && room.invite.expires > timestamp) {
      index.set(prefix + 'invite:' + room.invite.hash, Math.min(room.invite.expires, expiry));
    }
    return index;
  }

  async function commit(id, before, after) {
    const timestamp = now();
    const prior = pointers(before?.snapshot, 0), next = pointers(after, timestamp);
    const remove = [...prior.keys()].filter(key => !next.has(key));
    const keys = [dataKey(id), prefix + 'capacity', ...remove, ...next.keys()];
    // A poll renews the TTLs without changing the ciphertext that concurrent moves compare.
    const value = !after ? '' : after === before?.snapshot ? '=' : seal(id, after);
    return redis.command(['EVAL', commitRoom, keys.length, ...keys,
      before?.ciphertext ?? '', value, id, timestamp,
      after ? roomExpiresAt(after.room, timestamp) : 0, ROOM_LIMIT, remove.length, ROOM_MAX_AGE_MS,
      ...next.values()]);
  }

  async function loadRooms(store, indexes) {
    const ids = [...new Set((await fetchKeys(indexes)).filter(id => id !== null))];
    if (ids.some(id => !roomId.test(id))) throw new Error('Invalid room index');
    const ciphertexts = await fetchKeys(ids.map(dataKey));
    const previous = new Map();
    for (const [index, id] of ids.entries()) {
      const ciphertext = ciphertexts[index];
      if (ciphertext === null) continue;
      const snapshot = open(id, ciphertext);
      loadRoom(store, id, snapshot);
      previous.set(id, { snapshot, ciphertext });
    }
    return previous;
  }

  return {
    async run(input, transition) {
      try {
        const joining = input.body?.type === 'join';
        const admission = input.body?.type === 'create' || joining;
        const indexes = [];
        if (seatToken.test(input.token ?? '')) indexes.push(lookup('seat', input.token));
        if (joining && typeof input.body.invite === 'string' && inviteToken.test(input.body.invite)) {
          indexes.push(lookup('invite', input.body.invite));
        }

        for (let attempt = 1; attempt <= maxJoinAttempts; attempt++) {
          const store = new PrivateRoomStore(now);
          if (admission && attempt === 1 && !await allowed(roomRateScope(store, input))) return error(429, 'rate_limited');
          const previous = await loadRooms(store, indexes);
          if (!admission && !await allowed(roomRateScope(store, input))) return error(429, 'rate_limited');

          const result = transition(store);
          const id = result.changedRoomId ?? (input.body === null && result.body.room?.id);
          if (!id) return result;
          if (!roomId.test(id)) throw new Error('Invalid changed room');
          const room = store.rooms.get(id);
          const before = previous.get(id);
          const after = !room ? null : result.changedRoomId ? saveRoom(store, room) : before.snapshot;
          const saved = await commit(id, before, after);
          if (saved === 1) return result;
          if (saved === -1) return error(503, 'capacity');
          if (saved !== 0) return error(503, 'server_error');
          if (input.body === null) continue; // A poll may race another expiry transition.
          if (!joining) return error(409, 'stale_room');
          // A zero confirms nothing was written. Recheck the code and capacity on a fresh snapshot.
        }
        return joining ? error(404, 'invite_unavailable') : error(409, 'stale_room');
      } catch {
        // Never retry an uncertain write or switch to per-instance rooms.
      }
      return error(503, 'server_error');
    },
  };
}

function saveRoom(store, room) {
  const { id, created, touched, revision, status, host, members, invite } = room;
  return {
    version: 1,
    room: { id, created, touched, revision, status, host, members, invite, settings: { ...room.settings },
      ...(room.turnDeadline === undefined ? {} : { turnDeadline: room.turnDeadline }),
      match: room.match?.checkpoint() ?? null },
    sessions: members.map(member => store.sessions.get(member)),
  };
}

function loadRoom(store, id, snapshot) {
  const { version, room, sessions } = snapshot ?? {};
  const settings = restoreSettings(room?.settings);
  if (version !== 1 || room?.id !== id || !Number.isSafeInteger(room.created) || !Number.isSafeInteger(room.touched)
    || (room.turnDeadline !== undefined && (!Number.isSafeInteger(room.turnDeadline) || room.status !== 'match'))
    || room.created > room.touched || !Number.isSafeInteger(room.revision) || room.revision < 0
    || !Array.isArray(room.members) || room.members.length < 1 || room.members.length > 4
    || room.members.length > settings.maxPlayers
    || new Set(room.members).size !== room.members.length || room.members[0] !== room.host
    || !Array.isArray(sessions) || sessions.length !== room.members.length
    || !sessions.every((session, index) => digest.test(session?.id) && session.id === room.members[index]
      && session.roomId === id && seatToken.test(session.csrf) && session.seat === index
      && (session.left === undefined || (session.left === true && room.status === 'match')))
    || sessions.every(session => session.left)
    || !['lobby', 'match'].includes(room.status) || Boolean(room.match) !== (room.status === 'match')
    || (room.invite && (room.status !== 'lobby' || room.invite.roomId !== id || !digest.test(room.invite.hash)
      || !Number.isSafeInteger(room.invite.expires) || !Number.isSafeInteger(room.invite.revision)))) {
    throw new Error('Invalid private room snapshot');
  }
  // Do not let a transition mutate the loaded record used for CAS and pointer revocation.
  const restored = structuredClone(room);
  // Redis already checked the live room TTL. Poll timestamps are local to each store.
  restored.lastPoll = store.now();
  restored.settings = settings;
  restored.match = room.match ? restoreOnlineMatch(room.match, { settings: restored.settings }) : null;
  store.rooms.set(id, restored);
  for (const session of sessions) store.sessions.set(session.id, { ...session });
  if (restored.invite) store.invites.set(restored.invite.hash, restored.invite);
}
