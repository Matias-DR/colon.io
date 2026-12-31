export const takeRate = `-- riskon:rate:v1
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
if count >= tonumber(ARGV[1]) then return 0 end
if count == 0 then
  redis.call('SET', KEYS[1], '1', 'PX', ARGV[2])
else
  redis.call('INCR', KEYS[1])
end
return 1`;

// KEYS: room, capacity index, revoked pointers, then pointers to set.
// ARGV: expected/next ciphertext, id, now, expiry, limit, revoked count,
// capacity index lifetime, then one absolute deadline per pointer to set.
// "=" renews the current snapshot. An expired or changed snapshot fails the same CAS as a move.
export const commitRoom = `-- riskon:commit:v1
local current = redis.call('GET', KEYS[1]) or ''
if current ~= ARGV[1] then return 0 end
local writing = ARGV[2] ~= ''
if writing and ARGV[5] ~= '+inf' and tonumber(ARGV[5]) <= tonumber(ARGV[4]) then return 0 end
local id = ARGV[3]
local firstSet = 3 + tonumber(ARGV[7])
for i = firstSet, #KEYS do
  local pointer = redis.call('GET', KEYS[i])
  if pointer and pointer ~= id then return 0 end
end
if current == '' and redis.call('ZCOUNT', KEYS[2], '(' .. ARGV[4], '+inf') >= tonumber(ARGV[6]) then
  return -1
end

local function store(key, value, deadline)
  if deadline == '+inf' then
    redis.call('SET', key, value)
  else
    redis.call('SET', key, value, 'PXAT', deadline)
  end
end
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[4])
if writing then
  store(KEYS[1], ARGV[2] == '=' and current or ARGV[2], ARGV[5])
  redis.call('ZADD', KEYS[2], ARGV[5], id)
else
  redis.call('DEL', KEYS[1])
  redis.call('ZREM', KEYS[2], id)
end
if redis.call('ZCOUNT', KEYS[2], '+inf', '+inf') > 0 then
  redis.call('PERSIST', KEYS[2])
else
  redis.call('PEXPIRE', KEYS[2], ARGV[8])
end
for i = 3, firstSet - 1 do
  if redis.call('GET', KEYS[i]) == id then redis.call('DEL', KEYS[i]) end
end
for i = firstSet, #KEYS do
  store(KEYS[i], id, ARGV[9 + i - firstSet])
end
return 1`;
