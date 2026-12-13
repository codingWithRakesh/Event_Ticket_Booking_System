import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import { editProfile } from "./user.service.js";

export const profile = asyncHandler(async (req, res) => {
  return respond(res, req.user)
});

export const update = asyncHandler(async (req, res) => {
  const { name } = res.locals.body;
  if (!name) {
    return respond(res, null, 400, "Name is required");
  }
  const result = await editProfile(req.user!.id, name);
  if (!result) {
    return respond(res, null, 404, "User not found");
  }
  return respond(res, result, 200, "Profile updated successfully");
});
