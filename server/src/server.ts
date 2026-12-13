import { app } from "./app.js";
import { env } from "./config/env.js";
import { checkPostgres } from "./config/database.js";
import { checkRedis } from "./config/redis.js";
import { emailQueue } from "./queues/email.queue.js";
import { shutdown } from "./utils/shutdown.js";

export function startServer() {
  const server = app.listen({ port: env.PORT, host: env.HOST }, () => {
    console.log("Server listening on port", env.PORT);
    checkPostgres().catch((error) => {
      console.error(
        error.code === "3D000"
          ? "PostgreSQL connection failed. Check the database name in DATABASE_URL."
          : "PostgreSQL connection failed. Check DATABASE_URL and Neon access.",
      );
    });
    checkRedis().catch(() => {
      console.error(
        "Redis connection failed. Check REDIS_URL and Redis access.",
      );
    });
  });
  shutdown(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await emailQueue.close();
  });
}
