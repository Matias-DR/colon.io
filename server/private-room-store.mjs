import { createHash, randomBytes } from 'node:crypto';
import { expireTurn, turnKey } from '../prototype/coast-turn.mjs';
import { DEFAULT_SETTINGS } from '../prototype/coast-settings.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
export const roomCredentialDigest = hash;
const opaque = () => randomBytes(32).toString('base64url');
const inviteCode = () => randomBytes(18).toString('base64url');
const minute = 60_000;
export const ROOM_LIMIT = 64;
export const ROOM_MAX_AGE_MS = 480 * minute;
export const ROOM_DISCONNECT_MS = 30_000;
export function roomExpiresAt(room, lastSeen = Math.max(room.touched, room.lastPoll ?? 0)) {
  const disconnect = lastSeen + ROOM_DISCONNECT_MS;
  const idleDeadline = room.touched + 30 * minute;
  if (!room.match) return Math.min(disconnect, idleDeadline, room.created + ROOM_MAX_AGE_MS);
  // Only unfinished turns have a deadline. Avoid projecting the board on every poll.
  if (Number.isSafeInteger(room.turnDeadline)) return disconnect;
  // Older matches may not have started their clock yet.
  const state = room.match.state ?? room.match.view(null).state;
  return Number.isInteger(state.winner) ? Math.min(disconnect, idleDeadline) : disconnect;
}
const expired = (room, now) => roomExpiresAt(room) <= now;

export class PrivateRoomStore {
  constructor(now) {
    this.now = now;
    this.rooms = new Map();
    this.sessions = new Map();
    this.invites = new Map();
  }

  create(nickname) {
    this.sweep();
    if (this.rooms.size >= ROOM_LIMIT) return null;
    let id;
    do { id = randomBytes(16).toString('base64url'); } while (this.rooms.has(id));
    const now = this.now();
    const room = { id, created: now, touched: now, revision: 0, status: 'lobby', host: null, members: [], invite: null, match: null, settings: { ...DEFAULT_SETTINGS } };
    const credential = this.newSession(room, 0, nickname);
    room.host = credential.session.id;
    room.members.push(room.host);
    this.rooms.set(room.id, room);
    return { ...credential, room };
  }

  newSession(room, seat, nickname = '') {
    let token, id;
    do { token = opaque(); id = hash(token); } while (this.sessions.has(id));
    const session = { id, csrf: opaque(), roomId: room.id, seat };
    const name = nickname.trim();
    if (name) session.nickname = name;
    this.sessions.set(id, session);
    return { session, token };
  }

  member(token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
    const session = this.sessions.get(hash(token));
    const room = session && this.rooms.get(session.roomId);
    if (!room || session.left || !room.members.includes(session.id)) return null;
    if (expired(room, this.now())) { this.removeRoom(room); return null; }
    return { room, session };
  }

  touch(room) {
    room.revision++;
    room.touched = this.now();
  }

  revokeInvite(room) {
    if (room.invite) this.invites.delete(room.invite.hash);
    room.invite = null;
  }

  invite(room) {
    this.revokeInvite(room);
    let code, digest;
    do { code = inviteCode(); digest = hash(code); } while (this.invites.has(digest));
    this.touch(room);
    const entry = { hash: digest, roomId: room.id, revision: room.revision, expires: this.now() + 15 * minute };
    this.invites.set(digest, entry);
    room.invite = entry;
    return code;
  }

  join(code, nickname) {
    this.sweep();
    const entry = this.invites.get(hash(code));
    const room = entry && this.rooms.get(entry.roomId);
    if (!room || entry.expires <= this.now() || room.invite !== entry || room.status !== 'lobby' || room.members.length >= room.settings.maxPlayers) return null;
    const credential = this.newSession(room, room.members.length, nickname);
    room.members.push(credential.session.id);
    this.touch(room);
    return { ...credential, room };
  }

  view(room, session) {
    const host = session.id === room.host;
    const inviteRemainingMs = host && room.invite ? room.invite.expires - this.now() : 0;
    const nicknames = room.members.map(id => this.sessions.get(id).nickname ?? null);
    return { id: room.id, revision: room.revision, status: room.status, host, seat: session.seat, playerCount: room.members.length, settings: { ...room.settings },
      ...(nicknames.some(Boolean) ? { nicknames } : {}),
      ...(inviteRemainingMs > 0 ? { inviteRevision: room.invite.revision, inviteRemainingMs } : { inviteRevision: null }),
      ...(Number.isSafeInteger(room.turnDeadline)
        ? { turnRemainingMs: Math.max(0, room.turnDeadline - this.now()) } : {}),
      match: room.match ? room.match.view(session.seat) : null };
  }

  updateTurn(room, previousKey) {
    const key = turnKey(room.match?.view(null).state);
    if (key === null) delete room.turnDeadline;
    else if (key !== previousKey || !Number.isSafeInteger(room.turnDeadline)) room.turnDeadline = this.now() + room.settings.turnSeconds * 1000;
  }

  syncTurn(room) {
    if (!room.match || this.now() < room.turnDeadline) return false;
    if (!Number.isSafeInteger(room.turnDeadline)) {
      if (turnKey(room.match.view(null).state) === null) return false;
      // Old snapshots start their first tracked budget on the next member request.
      this.updateTurn(room, null);
      room.revision++;
      return true;
    }
    const read = () => room.match.view(room.match.view(null).state.actor);
    const changed = expireTurn(read, (action, actor) => room.match.act(actor, action));
    if (!changed) return false;
    this.updateTurn(room, null);
    this.touch(room);
    return true;
  }

  removeRoom(room) {
    this.rooms.delete(room.id);
    this.revokeInvite(room);
    for (const id of room.members) this.sessions.delete(id);
  }
  removeMember(room, session) {
    const remaining = room.members.find(id => id !== session.id && !this.sessions.get(id).left);
    if (!remaining) return this.removeRoom(room);
    if (room.match) {
      // Keep the engine's seat and nickname stable, but revoke access immediately.
      session.left = true;
      this.touch(room);
      return;
    }
    room.members = room.members.filter(id => id !== session.id);
    room.host = remaining;
    this.sessions.delete(session.id);
    room.members.forEach((id, seat) => { this.sessions.get(id).seat = seat; });
    this.touch(room);
  }
  sweep() {
    const now = this.now();
    for (const room of this.rooms.values()) {
      if (expired(room, now)) this.removeRoom(room);
      else if (room.invite?.expires <= now) this.revokeInvite(room);
    }
  }
}
