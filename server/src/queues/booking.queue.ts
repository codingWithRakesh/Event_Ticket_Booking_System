import { Queue } from "bullmq";
import { options } from "./options.js";

export const bookingQueue = new Queue<{ requestId: string }>(
  "booking",
  options,
);

bookingQueue.on("error", () => console.error("Booking queue unavailable"));

export async function enqueueBooking(requestId: string) {
  const job = await bookingQueue.add(
    "book",
    { requestId },
    { jobId: requestId },
  );
  if (await job.isFailed()) await job.retry();
}
