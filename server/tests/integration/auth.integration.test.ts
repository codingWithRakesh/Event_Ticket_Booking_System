import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { account, api, password, input } from "../helpers.js";
import { emailQueue } from "../../src/queues/email.queue.js";
import { generateOTP } from "../../src/utils/generateOTP.js";
import { redis } from "../../src/config/redis.js";
import { eq } from "drizzle-orm";
import { db } from "../../src/config/database.js";
import { users } from "../../src/database/schema.js";
import { otpKey } from "../../src/modules/otp/otp.repository.js";

async function register() {
  const email = randomUUID() + "@example.org";
  const registration = { email, name: "New user", password };
  const { body } = await api
    .post("/api/auth/register")
    .send(registration)
    .expect(201);
  expect(body.data).toMatchObject({ email_verified: false, role: "USER" });
  expect(body.data).not.toHaveProperty("password_hash");
  expect(body.data).not.toHaveProperty("otp");
  const id = body.data.id;
  const jobs = await emailQueue.getWaiting();
  const payload = jobs.find(
    (job) => job.data.kind === "otp" && job.data.userId === id,
  )?.data;
  if (payload?.kind !== "otp") throw new Error("OTP job missing");
  return { email, registration, id, otp: generateOTP(id, payload.nonce) };
}
const verify = (email: string, otp: string) =>
  api.post("/api/auth/verify-email").send({ email, otp });
const login = (email: string, value = password) =>
  api.post("/api/auth/login").send({ email, password: value });

it("registers, verifies, signs in and revokes a user", async () => {
  const { registration, email, otp, id } = await register();
  await api
    .post("/api/auth/register")
    .send({ ...registration, role: "ADMIN" })
    .expect(400);
  await api.post("/api/auth/register").send(registration).expect(409);
  await login(email).expect(403);
  await verify(email, otp).expect(200);
  await verify(email, otp).expect(400);
  await login(email, "incorrect-password").expect(401);
  const { body } = await login(email).expect(200);
  expect(body.data.user).not.toHaveProperty("password_hash");
  const auth = "Bearer " + body.data.accessToken;
  await api
    .post("/api/events")
    .set("Authorization", auth)
    .send(input())
    .expect(403);
  await api
    .patch("/api/users/me")
    .set("Authorization", auth)
    .send({ role: "ADMIN" })
    .expect(400);
  await api
    .patch("/api/users/me")
    .set("Authorization", auth)
    .send({ name: "Updated" })
    .expect(200);
  await api.get("/api/users/me").set("Authorization", auth).expect(200);
  await db.update(users).set({ token_version: 1 }).where(eq(users.id, id));
  await api.get("/api/users/me").set("Authorization", auth).expect(401);
});
it("rejects five wrong attempts, reuse and early resend", async () => {
  const { id, email, otp } = await register();
  const wrong = otp === "111111" ? "222222" : "111111";
  expect(await redis.ttl(otpKey(id))).toBeGreaterThan(290);
  await api.post("/api/auth/resend-otp").send({ email }).expect(429);
  await Promise.all(
    Array.from({ length: 5 }, () => verify(email, wrong).expect(400)),
  );
  await verify(email, otp).expect(400);
  expect(await redis.exists(otpKey(id))).toBe(0);
});
it("rejects expired codes and allows a fresh issue after cooldown", async () => {
  const { email, otp, id } = await register();
  await redis.expire(otpKey(id), 0);
  await verify(email, otp).expect(400);
  await redis.expire(otpKey(id) + ":cooldown", 0);
  await api.post("/api/auth/resend-otp").send({ email }).expect(202);
  expect(await redis.exists(otpKey(id))).toBe(1);
});
it("uses the same login for admins and loads live account permissions", async () => {
  const admin = await account("ADMIN");
  const { body } = await login(admin.email).expect(200);
  const auth = "Bearer " + body.data.accessToken;
  const bookings = await api
    .get("/api/admin/bookings")
    .set("Authorization", auth)
    .expect(200);
  expect(bookings.body.data).toEqual([]);
  await db.update(users).set({ role: "USER" }).where(eq(users.id, admin.id));
  await api.get("/api/admin/bookings").set("Authorization", auth).expect(403);
  await db
    .update(users)
    .set({ is_active: false })
    .where(eq(users.id, admin.id));
  await api.get("/api/users/me").set("Authorization", auth).expect(401);
});
