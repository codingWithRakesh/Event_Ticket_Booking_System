import { expect, it, vi } from "vitest";
import { account, book, drain, event } from "../helpers.js";
import { and, eq } from "drizzle-orm";
import { db } from "../../src/config/database.js";
import {
  bookings,
  bookingRequests,
  events,
  bookingEvents,
} from "../../src/database/schema.js";
import { bookingQueue } from "../../src/queues/booking.queue.js";
import { startBookingWorker } from "../../src/modules/bookings/booking.worker.js";

it("sells precisely ten tickets to 100 concurrent callers across four workers, including replays", async () => {
  const admin = await account("ADMIN");
  const id = await event(admin.auth, 10);
  const users = await Promise.all(Array.from({ length: 100 }, () => account()));
  const responses = await Promise.all(
    users.map((user) => book(user.auth, id).expect(202)),
  );
  const requests = responses.map(
    (response) => response.body.data.bookingRequestId,
  );
  expect(new Set(requests).size).toBe(100);
  const workers = Array.from({ length: 4 }, startBookingWorker);
  try {
    await drain();
    await vi.waitFor(
      async () => {
        expect(await bookingQueue.getCompletedCount()).toBe(100);
      },
      { timeout: 60000, interval: 1000 },
    );
    const completed = await bookingQueue.getCompleted(0, 99);
    await Promise.all(completed.map((job) => job.retry("completed")));
    await vi.waitFor(
      async () => {
        expect(await bookingQueue.getCompletedCount()).toBe(100);
      },
      { timeout: 60000, interval: 1000 },
    );
    const requestsForEvent = eq(bookingRequests.event_id, id);
    expect(
      await db.$count(
        bookingRequests,
        and(requestsForEvent, eq(bookingRequests.status, "COMPLETED")),
      ),
    ).toBe(10);
    expect(
      await db.$count(
        bookingRequests,
        and(
          requestsForEvent,
          eq(bookingRequests.status, "FAILED"),
          eq(bookingRequests.failure_reason, "Insufficient tickets available"),
        ),
      ),
    ).toBe(90);
    const [inventory] = await db
      .select({ remaining: events.available_tickets })
      .from(events)
      .where(eq(events.id, id));
    expect(inventory.remaining).toBe(0);
    const confirmed = await db
      .select({ quantity: bookings.quantity })
      .from(bookings)
      .where(and(eq(bookings.event_id, id), eq(bookings.status, "CONFIRMED")));
    expect(confirmed).toHaveLength(10);
    expect(confirmed.reduce((sum, row) => sum + row.quantity, 0)).toBe(10);
    expect(
      await db.$count(bookingEvents, eq(bookingEvents.event_type, "CONFIRMED")),
    ).toBe(10);
  } finally {
    await Promise.all(workers.map((worker) => worker.close()));
  }
}, 300000);
