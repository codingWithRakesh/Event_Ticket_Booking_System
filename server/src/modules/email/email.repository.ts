import { and, eq, isNull, or } from "drizzle-orm";
import type { Transaction } from "../../config/database.js";
import {
  bookingRequests,
  bookingEvents,
  bookings,
  outbox,
  users,
  type Notification,
} from "../../database/schema.js";

export async function lockNotice(tx: Transaction, id: string) {
  const [notice] = await tx
    .select({
      event_type: outbox.event_type,
      payload: outbox.payload,
      email: users.email,
    })
    .from(outbox)
    .leftJoin(bookingEvents, eq(bookingEvents.id, outbox.booking_event_id))
    .leftJoin(bookings, eq(bookings.id, bookingEvents.booking_id))
    .leftJoin(bookingRequests, eq(bookingRequests.id, outbox.request_id))
    .innerJoin(
      users,
      or(eq(users.id, bookings.user_id), eq(users.id, bookingRequests.user_id)),
    )
    .where(and(eq(outbox.id, id), isNull(outbox.delivered_at)))
    .for("update", { of: outbox });
  if (!notice || notice.event_type === "BOOK") return;

  return {
    event_type: notice.event_type,
    email: notice.email,
    payload: notice.payload as Notification,
  };
}

export async function delivered(tx: Transaction, id: string) {
  await tx
    .update(outbox)
    .set({ delivered_at: new Date() })
    .where(eq(outbox.id, id));
}
