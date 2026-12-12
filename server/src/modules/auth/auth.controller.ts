import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import * as service from "./auth.service.js";

const register = asyncHandler(async (_req, res) => {
  const { name, email, password } = res.locals.body;
  respond(
    res,
    await service.register(name, email, password),
    201,
    "Check your email for a verification code",
  );
});

const login = asyncHandler(async (_req, res) => {
  const { email, password } = res.locals.body;
  respond(res, await service.login(email, password));
});

export {
  register,
  login,
}