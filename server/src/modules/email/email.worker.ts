import { Worker } from "bullmq";
import { observe, workerOptions } from "../../queues/options.js";
import type { EmailJob } from "../../queues/email.queue.js";
import { handleEmail } from "./email.controller.js";

export function startEmailWorker() {
  return observe(
    new Worker<EmailJob>("email", (job) => handleEmail(job.data), {
      ...workerOptions,
      concurrency: 4,
    }),
  );
}
