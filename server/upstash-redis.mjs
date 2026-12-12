export class UpstashConfigError extends TypeError {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Use only the configured Upstash REST origin. No cookies, redirects, or retries. */
export function createUpstashRedis({ url, token, fetch: fetchRequest = globalThis.fetch }) {
  let endpoint;
  try { endpoint = new URL(url); } catch { /* Reject malformed URLs with the same static error. */ }
  if (!endpoint || endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.upstash.io') || endpoint.port
    || endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
    throw new UpstashConfigError('invalid_redis_rest_url', 'A canonical Upstash Redis HTTPS endpoint is required');
  }
  if (typeof token !== 'string' || !/^[A-Za-z0-9_.+/=-]{16,1024}$/.test(token)) {
    throw new UpstashConfigError('invalid_redis_rest_token', 'An Upstash Redis read/write token is required');
  }
  return {
    async command(args) {
      try {
        const response = await fetchRequest(endpoint.origin, {
          method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2500),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify(args),
        });
        if (!response.ok) throw new Error();
        const payload = await response.json();
        if (!payload || Object.hasOwn(payload, 'error') || !Object.hasOwn(payload, 'result')) throw new Error();
        return payload.result;
      } catch {
        // Provider responses may include sensitive command details. Never pass them through.
        throw new Error('Room storage unavailable');
      }
    },
  };
}
