import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { generateToken, verifyToken } from "../../src/utils/generateToken.js";
import { safeUser } from "../../src/modules/users/user.repository.js";
it("binds access to user and revocation version", () => {
  const id = randomUUID();
  const token = generateToken({ id, token_version: 4 });
  expect(verifyToken(token)).toMatchObject({ sub: id, version: 4 });
  expect(() => verifyToken("invalid")).toThrow();
});
it("omits authentication data", () => {
  const record = {
    id: randomUUID(),
    role: "ADMIN" as const,
    name: "Admin",
    email: "admin@example.org",
    email_verified: true,
    password_hash: "private",
    token_version: 1,
  };
  expect(safeUser(record)).not.toHaveProperty("password_hash");
  expect(safeUser(record)).not.toHaveProperty("token_version");
});
