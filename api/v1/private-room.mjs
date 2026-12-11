import { createVercelRoomHandler } from '../../server/vercel-private-room.mjs';

let handle;
export default {
  fetch(request) {
    handle ??= createVercelRoomHandler();
    return handle(request);
  },
};
