import { setTimeout as delay } from "node:timers/promises";
import { dispatchOne } from "../queues/outbox.js";
import { recover } from "../database/outbox.repository.js";
import { emailQueue } from "../queues/email.queue.js";
import { bookingQueue } from "../queues/booking.queue.js";
import { shutdown } from "../utils/shutdown.js";
import { redis } from "../config/redis.js";
import { channel } from "../queues/outbox.signal.js";

let stopping = false;
let pending = true;
let wake: (() => void) | undefined;
function signal() {
  pending = true;
  wake?.();
}

async function dispatch() {
  // This process dedicates the shared ioredis client to Pub/Sub.
  redis.on("message", signal);
  redis.on("ready", signal);
  let subscribed = false;
  let nextRecovery = 0;
  while (!stopping) {
    try {
      if (!subscribed) {
        await redis.subscribe(channel);
        subscribed = true;
      }
      pending = false;
      if (Date.now() >= nextRecovery) {
        await recover();
        nextRecovery = Date.now() + 60000;
      }
      while (!stopping && (await dispatchOne())) {
        // Drain all committed rows, coalescing wake-ups during busy periods.
      }
      if (!pending && !stopping) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 20 * 60 * 1000);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
        wake = undefined;
      }
    } catch {
      console.error("Outbox dispatch failed, retrying");
      if (!stopping) await delay(5000);
    }
  }
}
const running = dispatch();
shutdown(async () => {
  stopping = true;
  signal();
  await running;
  await Promise.all([bookingQueue.close(), emailQueue.close()]);
});
