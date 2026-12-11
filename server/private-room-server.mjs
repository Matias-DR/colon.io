import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, sep } from 'node:path';
import { PrivateRoomStore } from './private-room-store.mjs';

const apiPath = '/api/v1/private-room';
const maxBody = 4096;
const minute = 60_000;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2',
};
const securityHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'",
};

export async function startPrivateRoomServer({ port = 0, publicOrigin, webRoot, now = Date.now, matchFactory } = {}) {
  if (typeof matchFactory !== 'function') throw new TypeError('matchFactory is required');
  const configuredOrigin = publicOrigin === undefined ? null : new URL(publicOrigin);
  if (configuredOrigin && (configuredOrigin.protocol !== 'https:' || configuredOrigin.origin !== publicOrigin)) {
    throw new TypeError('publicOrigin must be an exact HTTPS origin, with no path');
  }
  const root = webRoot && await realpath(webRoot);
  if (root && !(await stat(join(root, 'index.html'))).isFile()) throw new Error('Build index.html is required');
  const store = new PrivateRoomStore(now);
  const cookieName = configuredOrigin ? '__Host-riskon_room' : 'riskon_room';
  const cookie = (token, extra = '') => `${cookieName}=${token}; Path=${configuredOrigin ? '/' : apiPath}; HttpOnly; SameSite=Strict${configuredOrigin ? '; Secure' : ''}${extra}`;
  const buckets = new Map();

  function allowed(key, limit) {
    const time = now();
    let bucket = buckets.get(key);
    if (!bucket || time - bucket.start >= minute) {
      bucket = { start: time, count: 0 };
      buckets.set(key, bucket);
    }
    if (bucket.count >= limit) return false;
    bucket.count++;
    return true;
  }

  const server = createServer({ maxHeaderSize: 8192, headersTimeout: 8000, requestTimeout: 10_000,
    keepAliveTimeout: 5000, connectionsCheckingInterval: 1000 }, async (req, res) => {
    const send = (status, data, extra) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, { ...securityHeaders, 'Content-Type': 'application/json; charset=utf-8', ...extra });
      res.end(JSON.stringify(data));
    };
    const fail = (status, error, extra) => send(status, { error }, extra);
    const serveRoom = (status, room, session, data, headers) => send(status,
      { room: store.view(room, session), csrf: session.csrf, ...data }, headers);
    try {
      const localHost = `127.0.0.1:${req.socket.localPort}`;
      const host = configuredOrigin?.host ?? localHost;
      const origin = configuredOrigin?.origin ?? `http://${localHost}`;
      if (req.headers.host !== host || !req.url.startsWith('/') || req.url.startsWith('//')) {
        return fail(400, 'invalid_request', { Connection: 'close' });
      }
      const url = new URL(req.url, origin);
      if (url.origin !== origin) return fail(400, 'invalid_request', { Connection: 'close' });
      if (url.pathname !== apiPath) {
        const file = req.method === 'GET' && root ? await readAsset(root, url.pathname) : null;
        if (!file) return fail(404, 'invalid_request');
        res.writeHead(200, { ...securityHeaders, 'Content-Type': file.type });
        return res.end(file.bytes);
      }

      const site = req.headers['sec-fetch-site'];
      const sender = req.headers.origin;
      if (url.search) return fail(400, 'invalid_request', { Connection: 'close' });
      if ((site !== undefined && site !== 'same-origin') || (sender !== undefined && sender !== origin)
        || (req.method === 'POST' && sender !== origin)) return fail(403, 'forbidden', { Connection: 'close' });
      if (req.method !== 'GET' && req.method !== 'POST') return fail(404, 'invalid_request', { Connection: 'close' });

      const token = parseCookie(req.headers.cookie, cookieName);
      if (req.method === 'GET') {
        const member = store.member(token);
        if (!member) return send(200, { room: null });
        if (!allowed('read:' + member.session.id, 180)) return fail(429, 'rate_limited');
        return serveRoom(200, member.room, member.session);
      }

      if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) {
        return fail(415, 'invalid_request', { Connection: 'close' });
      }
      if (Number(req.headers['content-length']) > maxBody) return fail(413, 'invalid_request', { Connection: 'close' });
      const raw = await readBody(req);
      if (raw === null) return fail(413, 'invalid_request', { Connection: 'close' });
      let body;
      try { body = JSON.parse(raw); } catch { return fail(400, 'invalid_request'); }
      if (!record(body) || typeof body.type !== 'string') return fail(400, 'invalid_request');

      // Do not yield between membership lookup, revision check and commit.
      const member = store.member(token);
      if (body.type === 'create' || body.type === 'join') {
        if (!allowed(body.type, 120)) return fail(429, 'rate_limited');
        let result;
        if (body.type === 'create') {
          if (!exactKeys(body, ['type'])) return fail(400, 'invalid_request');
          if (member) return fail(409, 'action_unavailable');
          result = store.create();
          if (!result) return fail(503, 'capacity');
        } else {
          if (!exactKeys(body, ['type', 'invite']) || typeof body.invite !== 'string') return fail(400, 'invalid_request');
          if (member || !/^[A-Za-z0-9_-]{24}$/.test(body.invite)) return fail(404, 'invite_unavailable');
          result = store.join(body.invite);
          if (!result) return fail(404, 'invite_unavailable');
        }
        return serveRoom(200, result.room, result.session, {}, { 'Set-Cookie': cookie(result.token) });
      }

      if (!member || !validCsrf(req.headers['x-riskon-csrf'], member.session.csrf)) return fail(403, 'forbidden');
      const { room, session } = member;
      if (!allowed('write:' + session.id, 90)) return fail(429, 'rate_limited');
      if (!validMutation(body)) return fail(400, 'invalid_request');
      if (body.roomId !== room.id || body.revision !== room.revision) return fail(409, 'stale_room');

      switch (body.type) {
        case 'invite': {
          if (room.host !== session.id || room.status !== 'lobby') return fail(403, 'forbidden');
          if (room.members.length >= 4) return fail(409, 'action_unavailable');
          const invite = store.invite(room);
          return serveRoom(200, room, session, { invite });
        }
        case 'start': {
          if (room.host !== session.id) return fail(403, 'forbidden');
          if (room.status !== 'lobby' || room.members.length < 2) return fail(409, 'action_unavailable');
          const match = matchFactory({ players: room.members.length });
          if (typeof match?.view !== 'function' || typeof match?.act !== 'function') return fail(500, 'server_error');
          room.match = match;
          room.status = 'match';
          store.revokeInvite(room);
          break;
        }
        case 'move':
          if (room.status !== 'match' || room.match.act(session.seat, body.action) !== true) return fail(409, 'action_unavailable');
          break;
        case 'leave':
          if (session.id === room.host || room.status === 'match') store.removeRoom(room);
          else store.removeMember(room, session);
          return send(200, { room: null }, { 'Set-Cookie': cookie('', '; Max-Age=0') });
      }
      store.touch(room);
      return serveRoom(200, room, session);
    } catch (error) {
      // Never expose request content, credentials, filesystem paths or stack traces.
      if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error?.code)) return fail(404, 'invalid_request');
      return fail(500, 'server_error', { Connection: 'close' });
    }
  });
  server.maxHeadersCount = 64;
  server.maxConnections = 128;
  await new Promise((ready, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', ready); });
  const sweep = setInterval(() => {
    store.sweep();
    const time = now();
    for (const [key, bucket] of buckets) if (time - bucket.start >= minute) buckets.delete(key);
  }, minute);
  sweep.unref();
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() {
      clearInterval(sweep);
      await new Promise((closed, reject) => server.close(error => error ? reject(error) : closed()));
    },
  };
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
  return ['invite', 'start', 'leave'].includes(body.type) && exactKeys(body, keys);
}

function readBody(req) {
  return new Promise((complete, reject) => {
    let size = 0;
    let chunks = [];
    req.on('data', chunk => {
      if (!chunks) return;
      size += chunk.length;
      if (size <= maxBody) chunks.push(chunk);
      else { chunks = null; req.pause(); complete(null); }
    });
    req.on('end', () => { if (chunks) complete(Buffer.concat(chunks, size).toString('utf8')); });
    req.on('error', reject);
  });
}

async function readAsset(root, path) {
  const entry = path === '/' || path === '/online';
  const name = entry ? 'index.html' : path.slice('/assets/'.length);
  if (!entry && (!path.startsWith('/assets/') || !/^[A-Za-z0-9._-]+\.(?:js|css|svg|png|webp|woff2)$/.test(name))) return null;
  const target = await realpath(entry ? join(root, name) : join(root, 'assets', name));
  const rel = relative(root, target);
  if (!rel || isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep) || !(await stat(target)).isFile()) return null;
  const bytes = entry
    ? (await readFile(target, 'utf8')).replace(/<head\b[^>]*>/i, head => head + '<meta name="riskon-room-service" content="enabled">')
    : await readFile(target);
  return { bytes, type: mime[extname(name)] };
}
