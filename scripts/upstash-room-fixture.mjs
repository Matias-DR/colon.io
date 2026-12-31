// A local model of the REST replies used by the room repository. It is not a Lua or Redis runtime.
export function roomRedisFixture(now) {
  const records = new Map(), occupied = new Map(), calls = [];
  let conflicts = 0, unavailable = false;
  const get = key => {
    const item = records.get(key);
    if (item && item.until <= now()) { records.delete(key); return null; }
    return item?.value ?? null;
  };
  async function command(args) {
    if (unavailable) throw new Error('Fixture storage unavailable');
    calls.push(args);
    const [method, ...params] = args;
    if (method === 'GET') return get(params[0]);
    if (method === 'MGET') return params.map(get);
    if (method !== 'EVAL') throw new Error('Unexpected fixture command');
    const [script, number, ...all] = params;
    const keys = all.slice(0, Number(number)), argv = all.slice(Number(number));
    if (script.startsWith('-- riskon:rate:v1')) {
      const at = Number(get(keys[0]) ?? 0);
      const [limit, window] = argv.map(Number);
      if (at >= limit) return 0;
      records.set(keys[0], { value: at + 1, until: at === 0 ? now() + window : records.get(keys[0]).until });
      return 1;
    }
    if (!script.startsWith('-- riskon:commit:v1')) throw new Error('Unexpected fixture script');
    const [expected, next, roomId, time, expiry, cap, count, , ...deadlines] = argv;
    const deadline = value => value === '+inf' ? Infinity : Number(value);
    const [roomKey, capacityKey, ...pointers] = keys;
    const remove = pointers.slice(0, Number(count)), set = pointers.slice(Number(count));
    if ((get(roomKey) ?? '') !== expected || (next && deadline(expiry) <= Number(time)) || set.some(key => get(key) !== null && get(key) !== roomId)) {
      conflicts++;
      return 0;
    }
    const active = occupied.get(capacityKey) ?? new Map();
    for (const [id, deadline] of active) if (deadline <= Number(time)) active.delete(id);
    if (!expected && active.size >= Number(cap)) return -1;
    occupied.set(capacityKey, active);
    if (next) {
      active.set(roomId, deadline(expiry));
      records.set(roomKey, { value: next === '=' ? expected : next, until: deadline(expiry) });
    } else {
      active.delete(roomId);
      records.delete(roomKey);
    }
    for (const key of remove) if (get(key) === roomId) records.delete(key);
    for (const [i, key] of set.entries()) records.set(key, { value: roomId, until: deadline(deadlines[i]) });
    return 1;
  }
  return { command, get, records, calls, get conflicts() { return conflicts; }, fail() { unavailable = true; } };
}
