import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { ApiError } from "./apiError.js";

export function generateToken(user: { id: string; token_version: number }) {
  return jwt.sign({ version: user.token_version }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: "HS256",
  });
}
const claims = z.object({
  sub: z.uuid(),
  version: z.number().int(),
  exp: z.number(),
});
export function verifyToken(token: string) {
  try {
    return claims.parse(
      jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }),
    );
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }
}
