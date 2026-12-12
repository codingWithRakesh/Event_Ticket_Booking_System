import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect } from "vitest";
import bcrypt from "bcrypt";
import request from "supertest";
import { app } from "../src/app.js";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/config/database.js";
import { testNamespace } from "../src/config/load.js";
import { bookingRequests } from "../src/database/schema.js";
import { redis, prefix } from "../src/config/redis.js";
import { migrate } from "../src/database/migrations.js";
import { bookingQueue } from "../src/queues/booking.queue.js";
import { emailQueue } from "../src/queues/email.queue.js";
import { dispatchOne } from "../src/queues/outbox.js";
import { generateToken } from "../src/utils/generateToken.js";
import {
  createAccount,
  markVerified,
} from "../src/modules/auth/auth.repository.js";
import type { Role } from "../src/modules/users/user.repository.js";

let migrated = false;
export const api = request(app);
export const password: string = randomUUID();
const hash = await bcrypt.hash(password, 4);
beforeAll(async () => {
  if (!testNamespace || prefix !== "tickets-" + testNamespace)
    throw new Error("Test isolation unavailable");
  await migrate(db, testNamespace);
  migrated = true;
  await redis.ping();
});
afterAll(async () => {
  try {
    await Promise.all([bookingQueue.close(), emailQueue.close()]);
    if (migrated) {
      for await (const keys of redis.scanStream({
        match: prefix + ":*",
        count: 200,
      })) {
        if (keys.length) await redis.del(...keys);
      }
    }
  } finally {
    redis.disconnect();
    try {
      if (migrated && testNamespace)
        await db.execute(
          sql`DROP SCHEMA ${sql.identifier(testNamespace)} CASCADE`,
        );
    } finally {
      await db.$client.end();
    }
  }
});
export async function account(role: Role = "USER") {
  const email = randomUUID() + "@example.org";
  const user = await createAccount("Tester", email, hash, role);
  const verified = role === "USER" ? await markVerified(user.id) : user;
  return {
    ...verified,
    auth: "Bearer " + generateToken({ id: user.id, token_version: 0 }),
  };
}
export function input(total = 10) {
  return {
    title: "Music Festival",
    description: "Live music",
    venue: "Kolkata",
    event_date: new Date(Date.now() + 86400000).toISOString(),
    ticket_price: 19.99,
    total_tickets: total,
  };
}
export async function event(admin: string, total = 10): Promise<string> {
  const response = await api
    .post("/api/events")
    .set("Authorization", admin)
    .send(input(total))
    .expect(201);
  return response.body.data.id;
}
export function book(
  auth: string,
  eventId: string,
  quantity = 1,
  key: string = randomUUID(),
) {
  return api
    .post("/api/events/" + eventId + "/book")
    .set("Authorization", auth)
    .set("Idempotency-Key", key)
    .send({ quantity });
}
export async function drain() {
  while (await dispatchOne()) {
    /* Dispatch until the committed outbox is empty. */
  }
}
export async function result(id: string) {
  const [request] = await db
    .select()
    .from(bookingRequests)
    .where(eq(bookingRequests.id, id));
  expect(request).toBeDefined();
  return request;
}
