import { and, eq, exists, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { db, type Transaction } from "../config/database.js";
import { bookingRequests, outbox } from "./schema.js";

export async function nextRecord(tx: Transaction) {
  const [record] = await tx
    .select({
      id: outbox.id,
      event_type: outbox.event_type,
      request_id: outbox.request_id,
    })
    .from(outbox)
    .where(isNull(outbox.processed_at))
    .orderBy(outbox.created_at, outbox.id)
    .limit(1)
    .for("update", { skipLocked: true });
  return record;
}

export async function dispatched(tx: Transaction, id: string) {
  await tx
    .update(outbox)
    .set({ processed_at: new Date() })
    .where(eq(outbox.id, id));
}
export async function recover() {
  const open = db
    .select({ id: bookingRequests.id })
    .from(bookingRequests)
    .where(
      and(
        eq(bookingRequests.id, outbox.request_id),
        inArray(bookingRequests.status, ["QUEUED", "PROCESSING"]),
      ),
    );
  await db
    .update(outbox)
    .set({ processed_at: null })
    .where(
      and(
        lt(outbox.processed_at, new Date(Date.now() - 600000)),
        or(
          and(eq(outbox.event_type, "BOOK"), exists(open)),
          and(ne(outbox.event_type, "BOOK"), isNull(outbox.delivered_at)),
        ),
      ),
    );
}
