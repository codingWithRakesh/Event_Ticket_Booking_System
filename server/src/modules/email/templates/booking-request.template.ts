import type { Notification } from "../../../database/schema.js";
import { layout, summary } from "./layout.js";
export const received = (data: Notification) =>
  layout(
    "Booking request received",
    "We will check availability.\n" + summary(data),
  );
