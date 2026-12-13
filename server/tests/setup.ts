import { randomUUID } from "node:crypto";
import { expect } from "vitest";

if (expect.getState().testPath?.includes("unit")) {
  process.env.DATABASE_URL = "postgresql://unit:unused@db.invalid/unused";
  process.env.REDIS_URL = "rediss://default:unused@redis.invalid:6379";
}
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: "5000",
  JWT_SECRET: randomUUID(),
  OTP_SECRET: randomUUID(),
  JWT_EXPIRES_IN: "15m",
  CLIENT_URL: "http://localhost:3000",
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "2525",
  SMTP_SECURE: "false",
  SMTP_USER: "local",
  SMTP_PASS: randomUUID(),
  EMAIL_FROM: "tickets@example.org",
});
