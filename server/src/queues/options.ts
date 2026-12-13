import { connection, prefix } from "../config/redis.js";
import type { Worker } from "bullmq";

export const options = {
  prefix,
  connection: { ...connection, maxRetriesPerRequest: 1 },
  streams: { events: { maxLen: 250 } },
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: { age: 3600, count: 200 },
    removeOnFail: { age: 86400, count: 100 },
  },
};

export const workerOptions = {
  prefix,
  connection: { ...connection, maxRetriesPerRequest: null },
  concurrency: 1,
  drainDelay: 60,
  stalledInterval: 120000,
};

export function observe(worker: Worker) {
  worker.on("error", () =>
    console.error(worker.name, "worker connection error"),
  );
  worker.on("failed", (job) =>
    console.error(
      worker.name,
      job?.name,
      "job failed on attempt",
      job?.attemptsMade,
    ),
  );
  return worker;
}
