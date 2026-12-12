import type { Response } from "express";
import { ApiResponse } from "./apiResponse.js";

export function respond<T>(
  res: Response,
  data: T,
  status = 200,
  message = "Success",
) {
  res.status(status).json(new ApiResponse(status, data, message));
}
