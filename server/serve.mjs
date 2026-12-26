import { fileURLToPath } from 'node:url';
import { createOnlineMatch } from './coast-match.mjs';
import { startPrivateRoomServer } from './private-room-server.mjs';

try {
  const port = Number(process.env.RISKON_PORT ?? 8787);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new RangeError('RISKON_PORT must be an integer from 0 to 65535');
  const publicOrigin = process.env.COLONYWAR_PUBLIC_ORIGIN;
  const webRoot = process.env.RISKON_WEB_ROOT ?? fileURLToPath(new URL('../dist/', import.meta.url));
  const server = await startPrivateRoomServer({ port, publicOrigin, webRoot, matchFactory: createOnlineMatch });
  console.log(publicOrigin ? `Private rooms: ${publicOrigin}/online (loopback listener ${server.origin})` : `Private rooms: ${server.origin}/online`);
} catch (error) {
  console.error(error.code === 'ENOENT' ? 'Build not found. Run npm run build or set RISKON_WEB_ROOT.' : error.message);
  process.exitCode = 1;
}
