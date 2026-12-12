import { expect, it } from "vitest";
import { bookingInput } from "../../src/modules/bookings/booking.routes.js";
it.each([0, -1, 1.1, "1", 1000001])("rejects quantity %s", (quantity) => {
  expect(bookingInput.safeParse({ quantity }).success).toBe(false);
});
