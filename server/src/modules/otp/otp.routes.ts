import { Router } from "express";
import { z } from "zod";
import { validate, email } from "../../middleware/validation.middleware.js";
import { rateLimit } from "../../middleware/rate-limit.middleware.js";
import { verify, resend } from "./otp.controller.js";
export const otp = Router();
otp.post(
  "/verify-email",
  rateLimit("verify", 25),
  validate(z.strictObject({ email, otp: z.string().regex(/^\d{6}$/) })),
  verify,
);
otp.post(
  "/resend-otp",
  rateLimit("resend", 5),
  validate(z.strictObject({ email })),
  resend,
);
