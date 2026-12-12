import { randomUUID } from "node:crypto";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const mode = z
  .enum(["development", "production", "test"])
  .default("development")
  .safeParse(process.env.NODE_ENV);
if (!mode.success) throw new Error("Check environment variables: NODE_ENV");
export const environment = mode.data;
export const testNamespace =
  environment === "test" && process.env.VITEST
    ? "test_" + randomUUID().replaceAll("-", "")
    : undefined;
