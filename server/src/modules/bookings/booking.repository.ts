import { and, desc, eq, getTableColumns, gt, gte, sql } from "drizzle-orm";
import { db, type Transaction } from "../../config/database.js";
import {
  bookingEvents,
  bookingRequests,
  bookings,
  events,
  outbox,
} from "../../database/schema.js";
import type { Page } from "../../middleware/validation.middleware.js";

type Booking = typeof bookings.$inferSelect;
type BookingRequest = Omit<
  typeof bookingRequests.$inferSelect,
  "idempotency_key"
>;
const { idempotency_key, ...requestFields } = getTableColumns(bookingRequests);

async function byKey(tx: Transaction, user: string, key: string): Promise<BookingRequest | undefined> {
  const [request] = await tx
    .select(requestFields)
    .from(bookingRequests)
    .where(and(eq(bookingRequests.user_id, user), eq(idempotency_key, key)));

  return request;
}

async function insertRequest(tx: Transaction, user: string, event: string, quantity: number, key: string): Promise<BookingRequest | undefined> {
  const [request] = await tx
    .insert(bookingRequests)
    .values({ user_id: user, event_id: event, quantity, idempotency_key: key })
    .onConflictDoNothing({ target: [bookingRequests.user_id, idempotency_key] })
    .returning(requestFields);

  return request;
}

async function enqueueRequest(tx: Transaction, request: BookingRequest, title: string): Promise<void> {
  const { id, quantity } = request;

  await tx.insert(outbox).values([
    { event_type: "BOOK", request_id: id, payload: {} },
    {
      event_type: "RECEIVED",
      request_id: id,
      payload: { title, quantity, reference: id },
    },
  ]);
}

async function ownedRequest(id: string, user: string): Promise<BookingRequest | undefined> {
  const [request] = await db
    .select(requestFields)
    .from(bookingRequests)
    .where(and(eq(bookingRequests.id, id), eq(bookingRequests.user_id, user)));

  return request;
}

async function markProcessing(id: string): Promise<void> {
  await db
    .update(bookingRequests)
    .set({ status: "PROCESSING" })
    .where(
      and(eq(bookingRequests.id, id), eq(bookingRequests.status, "QUEUED")),
    );
}

async function lockRequest(tx: Transaction, id: string) : Promise<BookingRequest | undefined> {
  const [request] = await tx
    .select(requestFields)
    .from(bookingRequests)
    .where(eq(bookingRequests.id, id))
    .for("update");

  return request;
}

async function fail(tx: Transaction, id: string, reason: string): Promise<void> {
  await tx
    .update(bookingRequests)
    .set({ status: "FAILED", failure_reason: reason })
    .where(eq(bookingRequests.id, id));
}

async function confirm(tx: Transaction, request: BookingRequest): Promise<Booking | undefined> {
  const { event_id, user_id, quantity, id } = request;

  const [reserved] = await tx
    .update(events)
    .set({ available_tickets: sql`${events.available_tickets} - ${quantity}` })
    .where(
      and(
        eq(events.id, event_id),
        gte(events.available_tickets, quantity),
        eq(events.status, "ACTIVE"),
        gt(events.event_date, sql`clock_timestamp()`),
      ),
    )
    .returning({
      total_amount: sql<string>`${events.ticket_price} * ${quantity}`,
    });

  if (!reserved) return;

  const [booking] = await tx
    .insert(bookings)
    .values({
      event_id,
      user_id,
      quantity,
      status: "CONFIRMED",
      total_amount: reserved.total_amount,
    })
    .returning();

  await tx
    .update(bookingRequests)
    .set({ status: "COMPLETED", booking_id: booking.id })
    .where(eq(bookingRequests.id, id));

  return booking;
}

async function record(tx: Transaction, booking: Booking, title: string, type: "CONFIRMED" | "CANCELLED"): Promise<void> {
  const payload = { title, quantity: booking.quantity, reference: booking.id };

  const [audit] = await tx
    .insert(bookingEvents)
    .values({ booking_id: booking.id, event_type: type, payload })
    .returning({ id: bookingEvents.id });

  await tx
    .insert(outbox)
    .values({ booking_event_id: audit.id, event_type: type, payload });
}

function list({ page, limit }: Page, user?: string): Promise<Booking[]> {
  return db
    .select()
    .from(bookings)
    .where(user ? eq(bookings.user_id, user) : undefined)
    .orderBy(desc(bookings.created_at), bookings.id)
    .limit(limit)
    .offset((page - 1) * limit);
}

async function ownedBooking(id: string, user: string): Promise<Booking | undefined> {
  const [booking] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.id, id), eq(bookings.user_id, user)));

  return booking;
}

async function lockBooking(tx: Transaction, id: string): Promise<Booking | undefined> {
  const [booking] = await tx
    .select()
    .from(bookings)
    .where(eq(bookings.id, id))
    .for("update");

  return booking;
}

async function restore(tx: Transaction, booking: Booking): Promise<Booking | undefined> {
  const [event] = await tx
    .update(events)
    .set({
      available_tickets: sql`${events.available_tickets} + ${booking.quantity}`,
    })
    .where(
      and(
        eq(events.id, booking.event_id),
        gt(events.event_date, sql`clock_timestamp()`),
      ),
    )
    .returning({ id: events.id });

  if (!event) return;

  const [cancelled] = await tx
    .update(bookings)
    .set({ status: "CANCELLED" })
    .where(eq(bookings.id, booking.id))
    .returning();

  return cancelled;
}

export {
  byKey,
  insertRequest,
  enqueueRequest,
  ownedRequest,
  markProcessing,
  lockRequest,
  fail,
  confirm,
  record,
  list,
  ownedBooking,
  lockBooking,
  restore,
}