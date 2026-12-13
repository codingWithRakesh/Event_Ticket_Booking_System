import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import * as service from "./otp.service.js";

export const verify = asyncHandler(async (_req, res) => {
  const { email, otp } = res.locals.body;
  respond(res, await service.verify(email, otp), 200, "Email verified");
});

export const resend = asyncHandler(async (_req, res) => {
  await service.resend(res.locals.body.email);
  respond(res, null, 202, "A code will be sent to eligible accounts");
});
