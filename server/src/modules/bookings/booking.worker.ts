import { Worker } from "bullmq";
import { observe, workerOptions } from "../../queues/options.js";
import { processRequest } from "./booking.service.js";

export function startBookingWorker() {
  return observe(
    new Worker<{ requestId: string }>(
      "booking",
      (job) => processRequest(job.data.requestId),
      workerOptions,
    ),
  );
}
