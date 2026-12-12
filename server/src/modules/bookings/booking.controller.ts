import { asyncHandler } from "../../utils/asyncHandler.js";
import { respond } from "../../utils/response.js";
import * as bookings from "./booking.service.js";

const submit = asyncHandler(async (req, res) => {
  const { params, body, headers } = res.locals;

  const result = await bookings.submit(
    req.user!.id,
    params.eventId,
    body.quantity,
    headers["idempotency-key"],
  );

  respond(res, result, 202, "Your booking request has been received");
});

const status = asyncHandler(async (req, res) => {
  const { params } = res.locals;

  const result = await bookings.status(params.requestId, req.user!.id);
  if (!result) {
    respond(res, null, 404, "Booking request not found");
    return;
  }

  respond(res, result, 200, "Booking request status retrieved successfully");
});


const details = asyncHandler(async (req, res) => {
  const { params } = res.locals;

  const result = await bookings.details(params.bookingId, req.user!.id);
  if (!result) {
    respond(res, null, 404, "Booking not found");
    return;
  }

  respond(res, result, 200, "Booking details retrieved successfully")
});

const mine = asyncHandler(async (req, res) =>{
  const { params } = res.locals;

  const result = await bookings.list(params, req.user!.id);
  if (!result) {
    respond(res, null, 404, "Booking not found");
    return;
  }

  respond(res, result, 200, "Booking details retrieved successfully")
});

const adminList = asyncHandler(async (_req, res) =>{
  const { params } = res.locals;

  const result = await bookings.list(params);
  if (!result) {
    respond(res, null, 404, "Booking not found");
    return;
  }

  respond(res, result, 200, "Booking details retrieved successfully")
});

const cancel = asyncHandler(async (req, res) =>{
  const { params } = res.locals;

  const result = await bookings.cancel(params.bookingId, req.user!);
  if (!result) {
    respond(res, null, 404, "Booking not found");
    return;
  }

  respond(res, result, 200, "Booking cancelled successfully");
});

export {
  submit,
  status,
  details,
  mine,
  adminList,
  cancel,
}