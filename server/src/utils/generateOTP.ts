import { createHmac, randomBytes } from "node:crypto";
import { env } from "../config/env.js";

function mac(value: string) {
  return createHmac("sha256", env.OTP_SECRET).update(value).digest();
}
// Workers derive the code from a random challenge. Queue data alone cannot reveal it.
export function generateOTP(userId: string, nonce: string) {
  const n = mac(`issue:${userId}:${nonce}`).readUIntBE(0, 6);
  return String(n % 1000000).padStart(6, "0");
}
export function challenge() {
  return randomBytes(32).toString("hex");
}
export function digest(userId: string, code: string) {
  return mac(`verify:${userId}:${code}`).toString("hex");
}
