import { expect, it } from "vitest";
import { api, account, event, book, result } from "../helpers.js";
import { eq } from "drizzle-orm";
import { db } from "../../src/config/database.js";
import { events } from "../../src/database/schema.js";
import { processRequest } from "../../src/modules/bookings/booking.service.js";

it("validates input, enforces ownership and idempotency, cancels exactly once", async () => {
  const { auth } = await account();
  const other = await account();
  const admin = await account("ADMIN");
  const id = await event(admin.auth, 3);
  await book(auth, id, -1).expect(400);
  await api
    .post("/api/events/" + id + "/book")
    .set("Authorization", auth)
    .send({ quantity: 1 })
    .expect(400);
  const responses = await Promise.all([
    book(auth, id, 2, "same").expect(202),
    book(auth, id, 2, "same").expect(202),
  ]);
  const requestId = responses[0].body.data.bookingRequestId;
  expect(responses[1].body.data.bookingRequestId).toBe(requestId);
  await book(auth, id, 1, "same").expect(409);
  const status = "/api/bookings/requests/" + requestId;
  await api.get(status).set("Authorization", other.auth).expect(404);
  await processRequest(requestId);
  const response = await api.get(status).set("Authorization", auth).expect(200);
  expect(response.body.data.status).toBe("COMPLETED");
  const path = "/api/bookings/" + response.body.data.booking_id;
  await api.get(path).set("Authorization", other.auth).expect(404);
  await api
    .post(path + "/cancel")
    .set("Authorization", other.auth)
    .expect(404);
  const details = await api.get(path).set("Authorization", auth).expect(200);
  expect(details.body.data.total_amount).toBe("39.98");
  const mine = await api
    .get("/api/bookings/me")
    .set("Authorization", auth)
    .expect(200);
  expect(mine.body.data).toEqual([details.body.data]);
  const nextPage = await api
    .get("/api/bookings/me?page=2&limit=1")
    .set("Authorization", auth)
    .expect(200);
  expect(nextPage.body.data).toEqual([]);
  await api
    .delete("/api/events/" + id)
    .set("Authorization", admin.auth)
    .expect(409);
  await api
    .put("/api/events/" + id)
    .set("Authorization", admin.auth)
    .send({ total_tickets: 1 })
    .expect(409);
  const failed = (await book(auth, id, 2)).body.data.bookingRequestId;
  await processRequest(failed);
  expect((await result(failed)).failure_reason).toMatch(/Insufficient/);
  const cancel = () => api.post(path + "/cancel").set("Authorization", auth);
  const cancelled = await Promise.all([cancel(), cancel()]);
  expect(cancelled.map((r) => r.status).sort()).toEqual([200, 409]);
  await cancel().expect(409);
  expect((await api.get("/api/events/" + id)).body.data.available_tickets).toBe(
    3,
  );
});
it("rejects late cancellation and checks the event again at processing time", async () => {
  const { auth } = await account();
  const admin = await account("ADMIN");
  const id = await event(admin.auth);
  const first = (await book(auth, id)).body.data.bookingRequestId;
  const second = (await book(auth, id)).body.data.bookingRequestId;
  await processRequest(first);
  await db
    .update(events)
    .set({ event_date: new Date(Date.now() - 60000) })
    .where(eq(events.id, id));
  await processRequest(second);
  expect((await result(second)).status).toBe("FAILED");
  await book(auth, id).expect(409);
  await api
    .post("/api/bookings/" + (await result(first)).booking_id + "/cancel")
    .set("Authorization", auth)
    .expect(409);
});
