import { transaction } from "../../config/database.js";
import { ApiError } from "../../utils/apiError.js";
import { upcoming, lockEvent } from "../events/event.repository.js";
import type { Page } from "../../middleware/validation.middleware.js";
import type { User } from "../users/user.repository.js";
import * as repo from "./booking.repository.js";
import { notifyOutbox } from "../../queues/outbox.signal.js";

async function submit(user: string, eventId: string, quantity: number, key: string): Promise<{ bookingRequestId: string; status: string }> {
  const request = await transaction(async (client) => {
    const existing = await repo.byKey(client, user, key);
    if (existing) return existing;

    const event = await upcoming(eventId, client);
    if (!event) throw new ApiError(409, "Event unavailable");
    const inserted = await repo.insertRequest(
      client,
      user,
      eventId,
      quantity,
      key,
    );

    if (!inserted) return repo.byKey(client, user, key);

    await repo.enqueueRequest(client, inserted, event.title);

    return inserted;
  });

  if (!request) throw new ApiError(409, "Booking request could not be created");
  
  if (request.event_id !== eventId || request.quantity !== quantity){
    throw new ApiError(409, "Idempotency key used for a different request");
  }
  if (request.status === "QUEUED") notifyOutbox();
  
  return { bookingRequestId: request.id, status: request.status };
}

async function processRequest(id: string): Promise<void> {
  await repo.markProcessing(id);

  const confirmed = await transaction(async (client) => {
    const request = await repo.lockRequest(client, id);

    if (!request || request.status !== "PROCESSING") return;

    const event = await lockEvent(client, request.event_id);
    if (!event || event.status !== "ACTIVE" || event.event_date.getTime() <= Date.now()){
      return repo.fail(client, id, "Event unavailable");
    }

    if (event.available_tickets < request.quantity){
      return repo.fail(client, id, "Insufficient tickets available");
    }

    const booking = await repo.confirm(client, request);
    if (!booking) return repo.fail(client, id, "Event unavailable");

    await repo.record(client, booking, event.title, "CONFIRMED");

    return true;
  });

  if (confirmed) notifyOutbox();
}

async function status(id: string, user: string): Promise<NonNullable<Awaited<ReturnType<typeof repo.ownedRequest>>>> {
  const request = await repo.ownedRequest(id, user)
  if (!request) throw new ApiError(404, "Booking request not found");

  return request;
}

async function details(id: string, user: string): Promise<NonNullable<Awaited<ReturnType<typeof repo.ownedBooking>>>> {
  const booking = await repo.ownedBooking(id, user);
  if (!booking) throw new ApiError(404, "Booking not found");

  return booking;
}

function list(page: Page, user?: string) : Promise<Awaited<ReturnType<typeof repo.list>>> {
  return repo.list(page, user);
}

async function cancel(id: string, actor: User) : Promise<Awaited<ReturnType<typeof repo.restore>>> {
  const result = await transaction(async (client) => {
    const booking = await repo.lockBooking(client, id);
    if (!booking || (actor.role !== "ADMIN" && booking.user_id !== actor.id)){
      throw new ApiError(404, "Booking not found");
    }

    if (booking.status !== "CONFIRMED"){
      throw new ApiError(409, "Only confirmed bookings can be cancelled");
    }

    const event = await lockEvent(client, booking.event_id);

    const cancelled = await repo.restore(client, booking);
    if (!cancelled) throw new ApiError(409, "Event already started");

    await repo.record(client, cancelled, event.title, "CANCELLED");

    return cancelled;
  });

  notifyOutbox();

  return result;
}

export {
  submit,
  processRequest,
  status,
  details,
  list,
  cancel
};