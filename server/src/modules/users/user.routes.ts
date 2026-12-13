import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.middleware.js";
import { validate, name } from "../../middleware/validation.middleware.js";
import { profile, update } from "./user.controller.js";

export const users = Router();

users
  .route("/me")
  .all(authenticate)
  .get(profile)
  .patch(validate(z.strictObject({ name })), update);
