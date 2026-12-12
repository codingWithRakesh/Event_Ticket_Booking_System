import { and, eq, gt, ilike, notExists, or, sql } from "drizzle-orm";
import { db, type Transaction } from "../../config/database.js";
import { bookings, events } from "../../database/schema.js";
import type { Page } from "../../middleware/validation.middleware.js";

export type EventInput = Pick<
  typeof events.$inferInsert,
  "title" | "description" | "venue" | "total_tickets"
> & { event_date: string; ticket_price: number };
export type Search = Page & { q?: string; title?: string; venue?: string };

function contains(value: string) {
  return "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
}
const active = and(
  eq(events.status, "ACTIVE"),
  gt(events.event_date, sql`clock_timestamp()`),
);
export function list({ q, title, venue, page, limit }: Search) {
  return db
    .select()
    .from(events)
    .where(
      and(
        active,
        q
          ? or(
              ilike(events.title, contains(q)),
              ilike(events.venue, contains(q)),
            )
          : undefined,
        title ? ilike(events.title, contains(title)) : undefined,
        venue ? ilike(events.venue, contains(venue)) : undefined,
      ),
    )
    .orderBy(events.event_date, events.id)
    .limit(limit)
    .offset((page - 1) * limit);
}
export async function upcoming(
  id: string,
  client: Transaction | typeof db = db,
) {
  const [event] = await client
    .select()
    .from(events)
    .where(and(eq(events.id, id), active));
  return event;
}
export async function lockEvent(tx: Transaction, id: string) {
  const [event] = await tx
    .select()
    .from(events)
    .where(eq(events.id, id))
    .for("update");
  return event;
}
export async function insert(data: EventInput, admin: string) {
  const [event] = await db
    .insert(events)
    .values({
      ...data,
      event_date: new Date(data.event_date),
      ticket_price: data.ticket_price.toFixed(2),
      available_tickets: data.total_tickets,
      created_by: admin,
    })
    .returning();
  return event;
}
export async function update(
  tx: Transaction,
  id: string,
  data: Partial<EventInput>,
  sold: number,
) {
  const [event] = await tx
    .update(events)
    .set({
      ...data,
      event_date: data.event_date ? new Date(data.event_date) : undefined,
      ticket_price: data.ticket_price?.toFixed(2),
      available_tickets:
        data.total_tickets === undefined
          ? undefined
          : data.total_tickets - sold,
    })
    .where(eq(events.id, id))
    .returning();
  return event;
}
export async function cancel(tx: Transaction, id: string) {
  const confirmed = tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.event_id, id), eq(bookings.status, "CONFIRMED")));
  const [event] = await tx
    .update(events)
    .set({ status: "CANCELLED" })
    .where(and(eq(events.id, id), notExists(confirmed)))
    .returning();
  return event;
}
