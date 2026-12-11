import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, sep } from 'node:path';
import { createMemoryRoomRepository, handlePrivateRoomRequest, roomApiPath, roomSecurityHeaders } from './private-room-api.mjs';

const minute = 60_000;
const maxBody = 4096;
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2',
};

export async function startPrivateRoomServer({ port = 0, publicOrigin, webRoot, now = Date.now, matchFactory } = {}) {
  if (typeof matchFactory !== 'function') throw new TypeError('matchFactory is required');
  const configuredOrigin = publicOrigin === undefined ? null : new URL(publicOrigin);
  if (configuredOrigin && (configuredOrigin.protocol !== 'https:' || configuredOrigin.origin !== publicOrigin)) {
    throw new TypeError('publicOrigin must be an exact HTTPS origin, with no path');
  }
  const root = webRoot && await realpath(webRoot);
  if (root && !(await stat(join(root, 'index.html'))).isFile()) throw new Error('Build index.html is required');
  const repository = createMemoryRoomRepository({ now });
  const server = createServer({ maxHeaderSize: 8192, headersTimeout: 8000, requestTimeout: 10_000,
    keepAliveTimeout: 5000, connectionsCheckingInterval: 1000 }, async (req, res) => {
    const send = (status, body, headers = {}) => {
      if (res.writableEnded || res.destroyed) return;
      res.writeHead(status, headers);
      res.end(body);
    };
    const fail = (status, error, headers = {}) => send(status, JSON.stringify({ error }), {
      ...roomSecurityHeaders, 'Content-Type': 'application/json; charset=utf-8', ...headers,
    });
    try {
      const localHost = `127.0.0.1:${req.socket.localPort}`;
      const host = configuredOrigin?.host ?? localHost;
      const origin = configuredOrigin?.origin ?? `http://${localHost}`;
      if (req.headers.host !== host || !req.url?.startsWith('/') || req.url.startsWith('//')) {
        return fail(400, 'invalid_request', { Connection: 'close' });
      }
      const url = new URL(req.url, origin);
      if (url.origin !== origin) return fail(400, 'invalid_request', { Connection: 'close' });
      if (url.pathname !== roomApiPath) {
        const file = req.method === 'GET' && root ? await readAsset(root, url.pathname) : null;
        if (!file) return fail(404, 'invalid_request');
        return send(200, file.bytes, { ...roomSecurityHeaders, 'Content-Type': file.type });
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) headers.set(name, value.join(', '));
        else if (value !== undefined) headers.set(name, value);
      }
      const response = await handlePrivateRoomRequest({ method: req.method, url: req.url, headers }, {
        origin, repository, matchFactory, readBody: limit => readBody(req, limit),
      });
      send(response.status, Buffer.from(await response.arrayBuffer()), Object.fromEntries(response.headers));
    } catch (error) {
      // Never expose request content, credentials, filesystem paths or stack traces.
      if (['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error?.code)) return fail(404, 'invalid_request');
      return fail(500, 'server_error', { Connection: 'close' });
    }
  });
  server.maxHeadersCount = 64;
  server.maxConnections = 128;
  await new Promise((ready, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', ready); });
  const sweep = setInterval(() => repository.sweep(), minute);
  sweep.unref();
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() {
      clearInterval(sweep);
      await new Promise((closed, reject) => server.close(error => error ? reject(error) : closed()));
    },
  };
}

function readBody(req, limit) {
  return new Promise((complete, reject) => {
    let size = 0;
    let chunks = [];
    req.on('data', chunk => {
      if (!chunks) return;
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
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
