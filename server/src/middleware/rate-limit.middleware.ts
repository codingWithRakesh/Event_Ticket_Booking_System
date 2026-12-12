import { redis, prefix } from "../config/redis.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";

const increment = `
 local hits=redis.call('INCR',KEYS[1])
 if hits==1 then redis.call('EXPIRE',KEYS[1],60) end
 return hits`;
export function rateLimit(action: string, limit: number) {
  return asyncHandler(async (req, _res, next) => {
    const hits = await redis.eval(
      increment,
      1,
      `${prefix}:limit:${action}:${req.ip}`,
    );
    if (Number(hits) > limit)
      throw new ApiError(429, "Too many requests, retry in a minute");
    next();
  });
}
