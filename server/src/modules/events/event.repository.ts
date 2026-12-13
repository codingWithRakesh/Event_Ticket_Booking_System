import { and, eq, gt, ilike, notExists, or, sql } from "drizzle-orm";
import { db, type Transaction } from "../../config/database.js";
import { bookings, events } from "../../database/schema.js";
import type { Page } from "../../middleware/validation.middleware.js";

type EventInput = Pick<
  typeof events.$inferInsert,
  "title" | "description" | "venue" | "total_tickets"
> & { event_date: string; ticket_price: number };
type Search = Page & { q?: string; title?: string; venue?: string };

function contains(value: string): string {
  return "%" + value.replace(/[\\%_]/g, "\\$&") + "%";
}

const active = and(
  eq(events.status, "ACTIVE"),
  gt(events.event_date, sql`clock_timestamp()`),
);

function list({ q, title, venue, page, limit }: Search): Promise<typeof events.$inferSelect[]> {
  const result = db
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

  return result;
}

async function upcoming(id: string, client: Transaction | typeof db = db): Promise<typeof events.$inferSelect | undefined> {
  const [event] = await client
    .select()
    .from(events)
    .where(and(eq(events.id, id), active));

  return event;
}

async function lockEvent(tx: Transaction, id: string): Promise<typeof events.$inferSelect> {
  const [event] = await tx
    .select()
    .from(events)
    .where(eq(events.id, id))
    .for("update");

  return event;
}

async function insert(data: EventInput, admin: string): Promise<typeof events.$inferSelect> {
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

async function update(tx: Transaction, id: string, data: Partial<EventInput>, sold: number): Promise<typeof events.$inferSelect> {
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

async function cancel(tx: Transaction, id: string) {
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

export {
  list,
  upcoming,
  lockEvent,
  insert,
  update,
  cancel,
}