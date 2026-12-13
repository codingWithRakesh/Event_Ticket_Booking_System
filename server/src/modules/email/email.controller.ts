import type { EmailJob } from "../../queues/email.queue.js";
import { deliverOTP, deliverNotice } from "./email.service.js";
import { ApiError } from "../../utils/apiError.js";
import { mailFailure } from "../../config/mail.js";

export async function handleEmail(data: EmailJob): Promise<void> {
  try {
    if (data.kind === "otp") await deliverOTP(data.userId, data.nonce);
    else await deliverNotice(data.id);
  } catch (error) {
    console.error("Failed to send email -", data.kind, "-", mailFailure(error));
    // BullMQ persists exception messages. Never persist SMTP or message contents.
    throw new ApiError(503, "Email delivery failed");
  }
}
