import * as events from "./event.repository.js";
import { ApiError } from "../../utils/apiError.js";
import { transaction } from "../../config/database.js";

export async function browse(filters: Parameters<typeof events.list>[0]) {
  return {
    page: filters.page,
    limit: filters.limit,
    events: await events.list(filters),
  };
}

export async function details(id: string) {
  const event = await events.upcoming(id);
  if (!event) throw new ApiError(404, "Event unavailable");
  return event;
}

export function create(data: Parameters<typeof events.insert>[0], admin: string) {
  return events.insert(data, admin);
}

export function change(id: string,patch?: Partial<Parameters<typeof events.insert>[0]>) {
  return transaction(async (client) => {
    const event = await events.lockEvent(client, id);
    if (!event || event.status !== "ACTIVE"){
      throw new ApiError(404, "Event unavailable");
    }

    if (event.event_date.getTime() <= Date.now()){
      throw new ApiError(409, "Event already started");
    }

    if (!patch) {
      const cancelled = await events.cancel(client, id);
      if (!cancelled) throw new ApiError(409, "Event has confirmed bookings");
      return cancelled;
    }

    const sold = event.total_tickets - event.available_tickets;
    if (patch.total_tickets !== undefined && patch.total_tickets < sold){
      throw new ApiError(409, "Capacity below tickets sold");
    }
    
    return events.update(client, id, patch, sold);
  });
}
