import express from "express";
import helmet from "helmet";
import cors from "cors";
import { env } from "./config/env.js";
import { auth } from "./modules/auth/auth.routes.js";
import { otp } from "./modules/otp/otp.routes.js";
import { users } from "./modules/users/user.routes.js";
import { events } from "./modules/events/event.routes.js";
import { bookings } from "./modules/bookings/booking.routes.js";
import { handleError } from "./middleware/error.middleware.js";
import { logRequest } from "./middleware/request-log.middleware.js";
import { ApiError } from "./utils/apiError.js";
import { respond } from "./utils/response.js";

export const app = express();
// On Render, use the nearest proxy's forwarded address for per-IP rate limits.
if (process.env.RENDER === "true") app.set("trust proxy", 1);
app.use(
  logRequest,
  helmet(),
  cors({ origin: [env.CLIENT_URL] }),
  express.json({ limit: "32kb" }),
);
app.get("/", (_req, res) => respond(res, { status: "ok" }));
app.use("/api/auth", auth, otp);
app.use("/api/users", users);
app.use("/api/events", events);
app.use("/api", bookings);
app.use(() => {
  throw new ApiError(404, "Route not found");
});
app.use(handleError);
