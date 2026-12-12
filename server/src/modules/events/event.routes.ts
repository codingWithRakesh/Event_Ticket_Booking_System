import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.middleware.js";
import { authorizeRoles } from "../../middleware/role.middleware.js";
import {
  id,
  validate,
  pagination,
} from "../../middleware/validation.middleware.js";
import * as controller from "./event.controller.js";

const term = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^[^\0]+$/);
const search = pagination
  .extend({
    q: term.optional(),
    title: term.optional(),
    venue: term.optional(),
  })
  .strict();
export const eventInput = z.strictObject({
  title: term,
  venue: term,
  description: z
    .string()
    .trim()
    .min(1)
    .max(5000)
    .regex(/^[^\0]+$/),
  event_date: z.iso
    .datetime({ offset: true })
    .refine((value) => Date.parse(value) > Date.now()),
  total_tickets: z.number().int().min(1).max(1000000),
  ticket_price: z.number().min(0).max(9999999999.99).multipleOf(0.01),
});
const admin = [authenticate, authorizeRoles("ADMIN")];
const eventId = validate(z.object({ id }), "params");
export const events = Router();
events.get(["/", "/search"], validate(search, "query"), controller.browse);
events.get("/:id", eventId, controller.details);
events.post("/", ...admin, validate(eventInput), controller.create);
events.put(
  "/:id",
  ...admin,
  eventId,
  validate(eventInput.partial().refine((v) => Object.keys(v).length > 0)),
  controller.update,
);
events.delete("/:id", ...admin, eventId, controller.remove);
