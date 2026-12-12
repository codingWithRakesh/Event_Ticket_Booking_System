import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authorizeRoles } from "../../middleware/role.middleware.js";
import {
  id,
  validate,
  pagination,
} from "../../middleware/validation.middleware.js";
import * as controller from "./booking.controller.js";
export const bookings = Router();
const user = authorizeRoles("USER");
const page = validate(pagination.strict(), "query");
const bookingId = validate(z.object({ bookingId: id }), "params");
export const bookingInput = z.strictObject({
  quantity: z.number().int().positive().max(1000000),
});
bookings.post(
  "/events/:eventId/book",
  authenticate,
  user,
  validate(z.object({ eventId: id }), "params"),
  validate(
    z.object({ "idempotency-key": z.string().regex(/^[!-~]{1,128}$/) }),
    "headers",
  ),
  validate(bookingInput),
  controller.submit,
);
bookings.get(
  "/bookings/requests/:requestId",
  authenticate,
  user,
  validate(z.object({ requestId: id }), "params"),
  controller.status,
);
bookings.get("/bookings/me", authenticate, user, page, controller.mine);
bookings.get(
  "/bookings/:bookingId",
  authenticate,
  user,
  bookingId,
  controller.details,
);
bookings.get(
  "/admin/bookings",
  authenticate,
  authorizeRoles("ADMIN"),
  page,
  controller.adminList,
);
bookings.post(
  "/bookings/:bookingId/cancel",
  authenticate,
  authorizeRoles("USER", "ADMIN"),
  bookingId,
  controller.cancel,
);
