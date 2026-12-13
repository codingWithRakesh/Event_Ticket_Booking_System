import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import * as events from "./event.service.js";

const browse = asyncHandler(async (_req, res): Promise<void> =>{
  const { query } = res.locals;

  const result = await events.browse(query);
  if (!result) {
    respond(res, null, 404, "No events found");
    return;
  }

  respond(res, result, 200, "Events retrieved successfully");
});

const details = asyncHandler(async (_req, res): Promise<void> =>{
  const { params } = res.locals;

  const result = await events.details(params.id);
  if (!result) {
    respond(res, null, 404, "Event not found");
    return;
  }

  respond(res, result, 200, "Event details retrieved successfully");
});

const create = asyncHandler(async (req, res) : Promise<void> =>{
  const { body } = res.locals;

  const result = await events.create(body, req.user!.id);
  if (!result) {
    respond(res, null, 400, "Event creation failed");
    return;
  }

  respond(res, result, 201, "Event created successfully");
});

const update = asyncHandler(async (_req, res) : Promise<void> =>{
  const { params, body } = res.locals;

  const result = await events.change(params.id, body);
  if (!result) {
    respond(res, null, 400, "Event update failed");
    return;
  }

  respond(res, result, 200, "Event updated successfully");
});

const remove = asyncHandler(async (_req, res) : Promise<void> =>{
  const { params } = res.locals;

  const result = await events.change(params.id);
  if (!result) {
    respond(res, null, 400, "Event deletion failed");
    return;
  }

  respond(res, result, 200, "Event deleted successfully");
});

export {
  browse,
  details,
  create,
  update,
  remove
}