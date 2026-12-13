import { challenge, digest, generateOTP } from "../../utils/generateOTP.js";
import { ApiError } from "../../utils/apiError.js";
import { pendingUserId, markVerified } from "../auth/auth.repository.js";
import { enqueueOTP } from "../email/email.queue.js";
import * as codes from "./otp.repository.js";

export async function sendOTP(id: string) {
  const nonce = challenge();

  const hash = digest(id, generateOTP(id, nonce));
  if (!(await codes.issue(id, hash))){
    throw new ApiError(429, "Wait 60 seconds before requesting another code");
  }

  try {
    await enqueueOTP(id, nonce);
  } catch {
    await codes.invalidate(id, hash);
    throw new ApiError(503, "Email queue unavailable. Request another code.");
  }
}

export async function resend(email: string) {
  const id = await pendingUserId(email);
  if (id) await sendOTP(id);
}

export async function verify(email: string, otp: string) {
  const id = await pendingUserId(email);
  if (!id || !(await codes.consume(id, digest(id, otp)))){
    throw new ApiError(400, "Invalid or expired code");
  }

  const verified = await markVerified(id);
  if (!verified) throw new ApiError(403, "Account unavailable");
  
  return verified;
}
