import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import * as events from "./event.service.js";

export const browse = asyncHandler(async (_req, res) =>
  respond(res, await events.browse(res.locals.query)),
);
export const details = asyncHandler(async (_req, res) =>
  respond(res, await events.details(res.locals.params.id)),
);
export const create = asyncHandler(async (req, res) =>
  respond(res, await events.create(res.locals.body, req.user!.id), 201),
);
export const update = asyncHandler(async (_req, res) =>
  respond(res, await events.change(res.locals.params.id, res.locals.body)),
);
export const remove = asyncHandler(async (_req, res) =>
  respond(res, await events.change(res.locals.params.id)),
);
