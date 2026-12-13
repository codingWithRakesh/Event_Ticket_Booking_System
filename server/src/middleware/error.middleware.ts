import type { ErrorRequestHandler } from "express";
import { ApiError } from "../utils/apiError.js";
export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  let failure: ApiError;
  if (error instanceof ApiError) failure = error;
  else if ([400, 413, 415].includes(error?.status))
    failure = new ApiError(error.status, "Invalid request body");
  else if (
    (error?.cause ?? error)?.message ===
    "timeout exceeded when trying to connect"
  ) {
    console.error("PostgreSQL pool checkout timed out");
    failure = new ApiError(503, "Database busy, please retry");
  } else {
    console.error("Unexpected request failure", error?.name);
    failure = new ApiError(500);
  }
  const { statusCode, message, success, data, errors } = failure;
  res.status(statusCode).json({ statusCode, message, success, data, errors });
};
