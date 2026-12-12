import { Router } from "express";
import { z } from "zod";
import {
  validate,
  email,
  password,
  name,
} from "../../middleware/validation.middleware.js";
import { rateLimit } from "../../middleware/rate-limit.middleware.js";
import * as controller from "./auth.controller.js";

const auth = Router();

auth.route("/register").post(rateLimit("register", 10), validate(z.strictObject({ name, email, password })), controller.register);
auth.route("/login").post(rateLimit("login", 15), validate(z.strictObject({ email, password })), controller.login);

export {
  auth,
};