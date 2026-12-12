import { expect, it } from "vitest";
import { eventInput } from "../../src/modules/events/event.routes.js";
const valid = {
  title: "Concert",
  description: "Jazz",
  venue: "Hall",
  event_date: "2099-01-01T10:00:00Z",
  ticket_price: 1.25,
  total_tickets: 50,
};
it("validates price precision, future time and capacity", () => {
  expect(eventInput.safeParse(valid).success).toBe(true);
  for (const patch of [
    { ticket_price: -1 },
    { ticket_price: 1.002 },
    { event_date: "2020-01-01T00:00:00Z" },
    { total_tickets: 0 },
  ]) {
    expect(eventInput.safeParse({ ...valid, ...patch }).success).toBe(false);
  }
});
