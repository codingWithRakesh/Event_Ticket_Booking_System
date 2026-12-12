import type { Notification } from "../../../database/schema.js";
import { layout, summary } from "./layout.js";
export const cancelled = (data: Notification) =>
  layout(
    "Booking cancelled",
    "Your booking has been cancelled.\n" + summary(data),
  );
