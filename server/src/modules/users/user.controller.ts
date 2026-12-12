import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import { editProfile } from "./user.service.js";
export const profile = asyncHandler(async (req, res) => respond(res, req.user));
export const update = asyncHandler(async (req, res) =>
  respond(res, await editProfile(req.user!.id, res.locals.body.name)),
);
