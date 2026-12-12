import { Queue } from "bullmq";
import { options } from "./options.js";
export type EmailJob =
  | { kind: "otp"; userId: string; nonce: string }
  | { kind: "notification"; id: string };
export const emailQueue = new Queue<EmailJob>("email", options);
emailQueue.on("error", () => console.error("Email queue unavailable"));
