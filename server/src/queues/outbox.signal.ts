import { prefix, redis } from "../config/redis.js";

export const channel = prefix + ":outbox";

export function notifyOutbox() {
  // This is only a wake-up signal. PostgreSQL retains the durable work.
  void redis.publish(channel, "ready").catch(() => {
    console.error("Outbox signal failed. Pending rows will be recovered.");
  });
}
