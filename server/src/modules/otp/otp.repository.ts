import { redis, prefix } from "../../config/redis.js";
export const otpKey = (id: string) => `${prefix}:otp:${id}`;

export async function issue(id: string, hash: string) {
  const key = otpKey(id);
  return redis.eval(
    `
 if not redis.call('SET',KEYS[2],'1','NX','EX',60) then return 0 end
 redis.call('HSET',KEYS[1],'digest',ARGV[1],'attempts',0)
 redis.call('EXPIRE',KEYS[1],300)
 return 1`,
    2,
    key,
    key + ":cooldown",
    hash,
  );
}

export async function invalidate(id: string, hash: string) {
  const key = otpKey(id);
  await redis.eval(
    `
 if redis.call('HGET',KEYS[1],'digest')==ARGV[1] then
 redis.call('DEL',KEYS[1],KEYS[2])
 end`,
    2,
    key,
    key + ":cooldown",
    hash,
  );
}

export async function consume(id: string, hash: string) {
  return redis.eval(
    `
 local expected=redis.call('HGET',KEYS[1],'digest')
 if not expected then return 0 end
 if expected==ARGV[1] then redis.call('DEL',KEYS[1]) return 1 end
 if redis.call('HINCRBY',KEYS[1],'attempts',1)>=5 then redis.call('DEL',KEYS[1]) end
 return 0`,
    1,
    otpKey(id),
    hash,
  );
}

export async function isCurrent(id: string, hash: string) {
  return (await redis.hget(otpKey(id), "digest")) === hash;
}
