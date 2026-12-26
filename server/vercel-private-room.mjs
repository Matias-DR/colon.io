import { createOnlineMatch } from './coast-match.mjs';
import { handlePrivateRoomRequest, roomSecurityHeaders } from './private-room-api.mjs';
import { createUpstashRedis, UpstashConfigError } from './upstash-redis.mjs';
import { createUpstashRoomRepository } from './upstash-room-repository.mjs';

const unavailable = () => Response.json({ error: 'server_error' }, { status: 503, headers: roomSecurityHeaders });

export function createVercelRoomHandler(env = process.env, { fetch, now, warn = message => console.warn(message) } = {}) {
  const failStartup = reason => {
    writeWarning(warn, '[private-room] startup_failed ' + reason);
    return unavailable;
  };
  if (env.VERCEL_ENV !== 'production') return failStartup('not_production');

  let stage = 'invalid_public_origin';
  try {
    const origin = new URL(env.COLONYWAR_PUBLIC_ORIGIN);
    if (origin.protocol !== 'https:' || origin.origin !== env.COLONYWAR_PUBLIC_ORIGIN) return failStartup(stage);
    stage = 'invalid_room_state_key';
    const secret = env.COLONYWAR_ROOM_STATE_KEY ?? '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) return failStartup(stage);
    const key = Buffer.from(secret, 'base64url');
    if (key.toString('base64url') !== secret) return failStartup(stage);

    stage = 'unexpected_startup_error';
    const useUpstashNames = env.UPSTASH_REDIS_REST_URL !== undefined || env.UPSTASH_REDIS_REST_TOKEN !== undefined;
    const url = useUpstashNames ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL;
    const token = useUpstashNames ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN;
    const redis = createUpstashRedis({ url, token, fetch });
    const repository = createUpstashRoomRepository({ redis, origin: origin.origin, key, now });
    let warnedOnRequestError = false;
    return async request => {
      try {
        const response = await handlePrivateRoomRequest(request, { origin: origin.origin, repository, matchFactory: createOnlineMatch });
        // The raw Node listener can close its socket on early errors; the edge owns this connection.
        response.headers.delete('Connection');
        return response;
      } catch {
        if (!warnedOnRequestError) {
          warnedOnRequestError = true;
          writeWarning(warn, '[private-room] request_failed unexpected_request_error');
        }
        return unavailable();
      }
    };
  } catch (error) {
    // Never log the error, configuration values, or request data.
    if (error instanceof UpstashConfigError && error.code === 'invalid_redis_rest_url') return failStartup('invalid_redis_rest_url');
    if (error instanceof UpstashConfigError && error.code === 'invalid_redis_rest_token') return failStartup('invalid_redis_rest_token');
    return failStartup(stage);
  }
}

function writeWarning(warn, message) {
  try { warn(message); } catch { /* Logging must not change the API response. */ }
}
