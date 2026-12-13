import { environment } from "./load.js";
import { z } from "zod";

const port = z.coerce.number().int().min(1).max(65535);
const secret = z.string().min(32);
const smtpHost = process.env.SMTP_HOST?.trim().toLowerCase();
const settings = z
  .object({
    PORT: port,
    HOST: z.string().trim().min(1).optional(),
    CLIENT_URL: z
      .url({ protocol: /^https?$/ })
      .transform((value) => new URL(value).origin),
    JWT_SECRET: secret,
    OTP_SECRET: secret,
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^([1-9]|[1-5]\d|60)m$/)
      .default("15m")
      .transform((value) => parseInt(value, 10) * 60),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: port.default(smtpHost === "smtp-relay.brevo.com" ? 2525 : 587),
    SMTP_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    SMTP_USER: z.string().min(1),
    SMTP_PASS: z.string().min(1),
    EMAIL_FROM: z.email(),
  })
  .refine((v) => v.OTP_SECRET !== v.JWT_SECRET, {
    path: ["OTP_SECRET"],
    message: "Use separate secrets",
  });
const parsed = settings.safeParse({
  ...process.env,
  SMTP_HOST: smtpHost,
  EMAIL_FROM: process.env.EMAIL_FROM || process.env.SMTP_USER,
});
if (!parsed.success)
  throw new Error(
    "Check environment variables: " +
      parsed.error.issues.map((i) => i.path.join(".")).join(", "),
  );
export const env = { ...parsed.data, NODE_ENV: environment };
