# Private rooms on Vercel Hobby

Use one Vercel project for the Vite build and `/api/v1/private-room`. Connect one free, single-primary Upstash Redis database for the private rooms. The local Node server and standalone game do not require Redis credentials.

## Deploy checklist

1. Import the feature branch into a single Vercel project on **Hobby** for a personal, non-commercial playtest. Set **Root Directory** to the repository root (`.`), not `prototype`: both `api/` and `vercel.json` must be visible. Use the Vite preset, Node 24, the repository's build settings, and `dist` output. The same domain serves `/online` and the Function. Do not set an external API URL.
2. Connect [Upstash for Redis](https://vercel.com/marketplace/upstash/upstash-kv) with its **Free** plan. Use one primary close to the Function region and **no read regions**: membership revocation must not depend on replication delay. Use a dedicated Redis database for this production site. Attach the credentials only to the **Production** environment.
3. Enable [system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables) so the Function can require `VERCEL_ENV=production`. Select the branch to use for the production deployment. Set the variables below. Preview/Development builds must not have access to production rooms.
4. After publishing, open the configured origin's `/online` in two browser profiles. Create a room, join once, start, take a turn, reload and confirm the same seat. Check that an expired or used invitation cannot enter and that an incognito browser without an invitation cannot see the room. Confirm the API responses are not cached.

| Production variable | Value |
| --- | --- |
| `RISKON_PUBLIC_ORIGIN` | Exact public HTTPS origin, e.g. `https://riskon.example` (no path or trailing slash). Use this same origin to open the application. |
| `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` | Upstash HTTPS endpoint and read/write REST token. The integration's `KV_REST_API_URL` and `KV_REST_API_TOKEN` complete pair is also accepted. Do not mix the pairs. |
| `RISKON_ROOM_STATE_KEY` | Separate 32 cryptographically random bytes encoded as base64url. Generate with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`; paste directly into the production secret setting. |

Do not add secrets to Git, the build command, Vite-prefixed variables, URLs, or logs. Infrastructure providers have their own access logs and retention policies.

**Free-tier capacity:** [Upstash Free](https://upstash.com/pricing/redis) includes 500,000 commands/month. Four visible player tabs polling every 1.25 seconds can make up to about 11,500 polls/hour before network latency; each authenticated poll sends three top-level Redis commands. Moves cost extra, and hidden tabs pause polling. Use the Upstash and [Vercel Hobby](https://vercel.com/docs/plans/hobby) usage dashboards rather than assuming unlimited free play. Select Free, not a paid usage-based plan.

**Local preflight:** Run `npm test`. In a shell with `VERCEL_ENV=production`, run `npm run build -- --mode vercel` followed by `node --test scripts/vercel-room-browser.test.mjs` with Playwright Chromium installed. This opens two isolated browser profiles against the built UI and Function handlers using a local Redis API model; it needs no provider keys and does not replace the post-deploy check above.

## Privacy and consistency

- The HTTP contract and authorization policy are shared with the [local room mode](private-online-rooms.md). Membership, exact Origin/Host, the session cookie, CSRF, strict schemas and per-revision writes still apply. Browser responses contain only the authenticated seat's projection. No public discovery, accounts, or chat is added.
- A Function restores one encrypted room snapshot (and the complete private engine state) when it needs it. This is encryption at the storage boundary, not end-to-end encryption between players: the game server must see the moves and hands to judge legality. AES-GCM authenticates the snapshot and binds it to its room key. Lookup indexes contain credential digests and opaque room IDs, never raw session cookies or invitation codes. The Redis token and encryption key are separate server-only credentials.
- Redis commits the checked snapshot and membership/invitation index changes together. Two instances cannot consume the same invitation or apply the same revision twice. A version conflict or uncertain write does not trigger a blind retry. Redis enforces the room cap and shared rate buckets; authorized reads do not renew room life.
- Snapshots and their indexes expire by the existing 30-minute idle or eight-hour absolute cap; invites have a maximum of 15 minutes. Closing a room removes its data and indices. Rotating the encryption key or changing the public origin creates an isolated namespace: open rooms cannot resume there, and old records expire by their existing deadlines.

## Internal interfaces

- `createOnlineMatch(options)` returns `{view(seat), act(seat, action), checkpoint()}`; `restoreOnlineMatch(checkpoint, {random}?)` reconstructs it. The versioned checkpoint is a detached, JSON-safe server object containing the seed, player count, authoritative rule state, journal, and journal sequence needed for exact continuity. Never return it through the HTTP API. Production RNG stays server-owned and independent of the public seed.
- `handlePrivateRoomRequest(request, {origin, repository, matchFactory, readBody?})` accepts a Web Request or request-like `{method, url, headers}` and produces a Web Response. `readBody(maxBytes)` is an optional bounded raw-body adapter for Node HTTP. The protocol exports `roomApiPath`, `roomSecurityHeaders`, `roomRateScope(store, input)`, and `createMemoryRoomRepository({now}?)`. Storage uses `repository.run(input, transition)` with `{token, csrf, body}` (`body:null` for GET). The synchronous transition runs existing `PrivateRoomStore` methods and returns `{status, body, cookie?, changedRoomId?}`; `cookie:null` clears it and `changedRoomId` appears only on an accepted mutation. Stores check scope/rate before applying the transition. On Redis, commit must compare against the loaded ciphertext before returning the result.
- `PrivateRoomStore` exports `roomCredentialDigest`, `roomExpiresAt`, `ROOM_LIMIT`, and `ROOM_MAX_AGE_MS` so cloud storage does not redefine identity or expiry rules. `createUpstashRoomRepository({redis, origin, key, now}?)` uses a Redis `command(args)` client and the checkpoint interfaces above. The Vercel entry point must pass the canonical configured HTTPS origin, not a forwarded host supplied by the request.

Vercel API/runtime reference: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js). Storage reference: [Upstash REST commands](https://upstash.com/docs/redis/features/restapi) and [primary/read-region behavior](https://upstash.com/docs/redis/features/globaldatabase).
