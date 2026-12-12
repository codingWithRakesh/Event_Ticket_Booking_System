import { transaction } from "../config/database.js";
import { nextRecord, dispatched } from "../database/outbox.repository.js";
import { enqueueNotification } from "../modules/email/email.queue.js";
import { enqueueBooking } from "./booking.queue.js";

export function dispatchOne() {
  return transaction(async (client) => {
    const record = await nextRecord(client);
    if (!record) return false;
    if (record.event_type === "BOOK" && record.request_id)
      await enqueueBooking(record.request_id);
    else await enqueueNotification(record.id);
    await dispatched(client, record.id);
    return true;
  });
}
