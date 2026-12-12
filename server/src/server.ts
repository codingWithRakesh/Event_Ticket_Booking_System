import { app } from "./app.js";
import { env } from "./config/env.js";
import { emailQueue } from "./queues/email.queue.js";
import { shutdown } from "./utils/shutdown.js";

export function startServer() {
  const server = app.listen(env.PORT, () =>
    console.log("Server listening on port", env.PORT),
  );
  shutdown(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await emailQueue.close();
  });
}
