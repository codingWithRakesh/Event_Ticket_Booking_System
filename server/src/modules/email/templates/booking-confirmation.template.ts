import type { Notification } from "../../../database/schema.js";
import { layout, summary } from "./layout.js";
export const confirmed = (data: Notification) =>
  layout("Booking confirmed", "Your tickets are confirmed.\n" + summary(data));
