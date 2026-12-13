import { Redis } from "ioredis";
import { environment, testNamespace } from "./load.js";
import { redisOptions } from "./connections.js";

export const connection = redisOptions(process.env.REDIS_URL);
export const prefix = "tickets-" + (testNamespace ?? environment);
export const redis = new Redis({
  ...connection,
  lazyConnect: true,
  maxRetriesPerRequest: 1,
  commandTimeout: 5000,
});
redis.on("error", () => console.error("Redis unavailable"));

export async function checkRedis() {
  await redis.ping();
  console.log("Redis connected");
}
