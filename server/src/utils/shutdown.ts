import { db } from "../config/database.js";
import { redis } from "../config/redis.js";

export function shutdown(close: () => Promise<unknown>) {
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    const timeout = setTimeout(() => process.exit(1), 40000);
    try {
      await close();
      redis.disconnect();
      await db.$client.end();
      clearTimeout(timeout);
    } catch {
      console.error("Shutdown failed");
      process.exitCode = 1;
    }
  }
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
