import { emailQueue } from "../../queues/email.queue.js";

export function enqueueOTP(userId: string, nonce: string) {
  return emailQueue.add(
    "verify",
    { kind: "otp", userId, nonce },
    { jobId: nonce, removeOnComplete: true },
  );
}

export async function enqueueNotification(id: string) {
  const job = await emailQueue.add(
    "notification",
    { kind: "notification", id },
    { jobId: id },
  );
  if (await job.isFailed()) await job.retry();
  console.log("Booking email queued");
}
