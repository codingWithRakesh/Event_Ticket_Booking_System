import { SMTPServer } from "smtp-server";
import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  account,
  api,
  book,
  event,
  drain,
  result,
  password,
} from "../helpers.js";
import { env } from "../../src/config/env.js";
import { eq, isNotNull } from "drizzle-orm";
import { db } from "../../src/config/database.js";
import { outbox } from "../../src/database/schema.js";
import { processRequest } from "../../src/modules/bookings/booking.service.js";
import { confirmed } from "../../src/modules/email/templates/booking-confirmation.template.js";

it("escapes event data", () => {
  const { html } = confirmed({
    title: "<script>&",
    quantity: 1,
    reference: "id",
  });
  expect(html).toContain("&lt;script&gt;&amp;");
});
it("sends verification and committed notifications through SMTP once per event", async () => {
  const inbox: string[] = [];
  const smtp = new SMTPServer({
    disabledCommands: ["STARTTLS"],
    allowInsecureAuth: true,
    onAuth(_auth, _session, done) {
      done(null, { user: "local" });
    },
    onData(stream, _session, done) {
      let message = "";
      stream.on("data", (part) => (message += part.toString()));
      stream.on("end", () => {
        inbox.push(message);
        done();
      });
    },
  });
  await new Promise<void>((resolve) => smtp.listen(0, "127.0.0.1", resolve));
  const address = smtp.server.address();
  if (!address || typeof address === "string")
    throw new Error("SMTP listener unavailable");
  env.SMTP_PORT = address.port;
  const { startEmailWorker } =
    await import("../../src/modules/email/email.worker.js");
  const worker = startEmailWorker();
  try {
    const email = randomUUID() + "@example.org";
    await api
      .post("/api/auth/register")
      .send({ name: "Local", email, password })
      .expect(201);
    await vi.waitFor(() => expect(inbox.length).toBe(1), { timeout: 8000 });
    const otp = inbox[0].match(/verification code is (\d{6})/)?.[1];
    if (!otp) throw new Error("Missing code in SMTP message");
    await api.post("/api/auth/verify-email").send({ email, otp }).expect(200);
    const admin = await account("ADMIN");
    const owner = await account();
    const id = await event(admin.auth);
    const reqId = (await book(owner.auth, id)).body.data.bookingRequestId;
    await processRequest(reqId);
    await drain();
    await vi.waitFor(() => expect(inbox.length).toBe(3), { timeout: 8000 });
    const booking = (await result(reqId)).booking_id;
    await api
      .post("/api/bookings/" + booking + "/cancel")
      .set("Authorization", admin.auth)
      .expect(200);
    await drain();
    await vi.waitFor(
      async () => {
        expect(await db.$count(outbox, isNotNull(outbox.delivered_at))).toBe(3);
      },
      { timeout: 8000 },
    );
    const [notice] = await db
      .select({ id: outbox.id })
      .from(outbox)
      .where(eq(outbox.event_type, "CONFIRMED"));
    const { deliverNotice } =
      await import("../../src/modules/email/email.service.js");
    await deliverNotice(notice.id);
    expect(inbox.length).toBe(4);
    for (const subject of [
      "Verify your email",
      "Booking request received",
      "Booking confirmed",
      "Booking cancelled",
    ]) {
      expect(
        inbox.filter((message) => message.includes("Subject: " + subject))
          .length,
      ).toBe(1);
    }
  } finally {
    await worker.close();
    await new Promise<void>((resolve) => smtp.close(resolve));
  }
});
