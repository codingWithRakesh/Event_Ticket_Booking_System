import {
  boolean,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid().defaultRandom().primaryKey();
const time = () => timestamp({ withTimezone: true });
const timestamps = () => ({
  created_at: time().defaultNow().notNull(),
  updated_at: time()
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
});

export const users = pgTable("users", {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  password_hash: text().notNull(),
  role: text({ enum: ["USER", "ADMIN"] }).default("USER").notNull(),
  email_verified: boolean().default(false).notNull(),
  is_active: boolean().default(true).notNull(),
  token_version: integer().default(0).notNull(),
  ...timestamps(),
});

export const events = pgTable("events", {
  id: id(),
  title: text().notNull(),
  description: text().notNull(),
  venue: text().notNull(),
  event_date: time().notNull(),
  total_tickets: integer().notNull(),
  available_tickets: integer().notNull(),
  ticket_price: numeric({ precision: 12, scale: 2 }).notNull(),
  status: text({ enum: ["ACTIVE", "CANCELLED"] }).default("ACTIVE").notNull(),
  created_by: uuid().notNull().references(() => users.id),
  ...timestamps(),
});

const ticketFields = () => ({
  id: id(),
  user_id: uuid().notNull().references(() => users.id),
  event_id: uuid().notNull().references(() => events.id),
  quantity: integer().notNull(),
});

export const bookings = pgTable("bookings", {
  ...ticketFields(),
  total_amount: numeric({ precision: 18, scale: 2 }).notNull(),
  status: text({
    enum: ["PENDING", "CONFIRMED", "CANCELLED", "FAILED"],
  }).notNull(),
  ...timestamps(),
});

export const bookingRequests = pgTable("booking_requests",{
    ...ticketFields(),
    idempotency_key: text().notNull(),
    status: text({ enum: ["QUEUED", "PROCESSING", "COMPLETED", "FAILED"] }).default("QUEUED").notNull(),
    booking_id: uuid().unique().references(() => bookings.id),
    failure_reason: text(),
    ...timestamps(),
  },
  (t) => [unique().on(t.user_id, t.idempotency_key)],
);

export type Notification = {
  title: string;
  quantity: number;
  reference: string;
};

export const bookingEvents = pgTable("booking_events",{
    id: id(),
    booking_id: uuid().notNull().references(() => bookings.id),
    event_type: text({ enum: ["CONFIRMED", "CANCELLED"] }).notNull(),
    payload: jsonb().$type<Notification>().notNull(),
    created_at: time().defaultNow().notNull(),
  },
  (t) => [unique().on(t.booking_id, t.event_type)],
);

export const outbox = pgTable("outbox",{
    id: id(),
    event_type: text({
      enum: ["BOOK", "RECEIVED", "CONFIRMED", "CANCELLED"],
    }).notNull(),
    request_id: uuid().references(() => bookingRequests.id),
    booking_event_id: uuid().unique().references(() => bookingEvents.id),
    payload: jsonb().$type<Notification | Record<string, never>>().notNull(),
    processed_at: time(),
    delivered_at: time(),
    created_at: time().defaultNow().notNull(),
  },
  (t) => [unique().on(t.request_id, t.event_type)],
);
