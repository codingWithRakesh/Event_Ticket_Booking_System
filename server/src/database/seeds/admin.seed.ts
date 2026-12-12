import bcrypt from "bcrypt";
import { z } from "zod";
import { createDatabase } from "../../config/database.js";
import {
  name,
  email,
  password,
} from "../../middleware/validation.middleware.js";
import {
  createAccount,
  findAccount,
} from "../../modules/auth/auth.repository.js";
import { ApiError } from "../../utils/apiError.js";

const database = createDatabase(true);
try {
  const config = z
    .object({
      ADMIN_NAME: name,
      ADMIN_EMAIL: email,
      ADMIN_PASSWORD: password.refine((v) => v.length >= 12),
    })
    .safeParse(process.env);
  if (!config.success)
    throw new ApiError(
      400,
      "Set a valid admin name, email and password (12+ characters)",
    );
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = config.data;
  const user = await createAccount(
    ADMIN_NAME,
    ADMIN_EMAIL,
    await bcrypt.hash(ADMIN_PASSWORD, 12),
    "ADMIN",
    database,
  );
  if (!user && (await findAccount(ADMIN_EMAIL, database))?.role !== "ADMIN")
    throw new ApiError(409, "Email belongs to a non-admin account");
  console.log(user ? "Admin created" : "Admin already exists");
} catch (error) {
  console.error(
    error instanceof ApiError
      ? error.message
      : "Admin seed failed. Check Neon access and migrations.",
  );
  process.exitCode = 1;
} finally {
  await database.$client.end();
}
