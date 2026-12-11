import { createOnlineMatch } from './coast-match.mjs';
import { handlePrivateRoomRequest, roomSecurityHeaders } from './private-room-api.mjs';
import { createUpstashRedis } from './upstash-redis.mjs';
import { createUpstashRoomRepository } from './upstash-room-repository.mjs';

const unavailable = () => Response.json({ error: 'server_error' }, { status: 503, headers: roomSecurityHeaders });

export function createVercelRoomHandler(env = process.env, { fetch, now } = {}) {
  if (env.VERCEL_ENV !== 'production') return unavailable;
  try {
    const origin = new URL(env.RISKON_PUBLIC_ORIGIN);
    if (origin.protocol !== 'https:' || origin.origin !== env.RISKON_PUBLIC_ORIGIN) return unavailable;
    const secret = env.RISKON_ROOM_STATE_KEY ?? '';
    if (!/^[A-Za-z0-9_-]{43}$/.test(secret)) return unavailable;
    const key = Buffer.from(secret, 'base64url');
    if (key.toString('base64url') !== secret) return unavailable;

    const useUpstashNames = env.UPSTASH_REDIS_REST_URL !== undefined || env.UPSTASH_REDIS_REST_TOKEN !== undefined;
    const url = useUpstashNames ? env.UPSTASH_REDIS_REST_URL : env.KV_REST_API_URL;
    const token = useUpstashNames ? env.UPSTASH_REDIS_REST_TOKEN : env.KV_REST_API_TOKEN;
    const redis = createUpstashRedis({ url, token, fetch });
    const repository = createUpstashRoomRepository({ redis, origin: origin.origin, key, now });
    return async request => {
      try {
        const response = await handlePrivateRoomRequest(request, { origin: origin.origin, repository, matchFactory: createOnlineMatch });
        // The raw Node listener can close its socket on early errors; the edge owns this connection.
        response.headers.delete('Connection');
        return response;
      } catch {
        return unavailable();
      }
    };
  } catch {
    return unavailable;
  }
}
