import type { RequestHandler } from "express";
import type { Role } from "../modules/users/user.repository.js";
import { ApiError } from "../utils/apiError.js";

export function authorizeRoles(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) throw new ApiError(401, "Login required");
    if (!roles.includes(req.user.role))
      throw new ApiError(403, "Permission denied");
    next();
  };
}
