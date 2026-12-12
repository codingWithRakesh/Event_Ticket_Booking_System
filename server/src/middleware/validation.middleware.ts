import { z } from "zod";
import type { RequestHandler } from "express";
import { ApiError } from "../utils/apiError.js";

export const name = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\0]+$/);
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, "Use at most 72 bytes");
export const id = z.uuid().transform((value) => value.toLowerCase());
export const pagination = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type Page = z.infer<typeof pagination>;
export function validate(
  schema: z.ZodType,
  source: "body" | "query" | "params" | "headers" = "body",
): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success)
      throw new ApiError(
        400,
        "Invalid " + source,
        result.error.issues.map(({ path, code }) => ({ path, code })),
      );
    res.locals[source] = result.data;
    next();
  };
}
