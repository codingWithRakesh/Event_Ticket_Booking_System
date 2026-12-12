import { and, eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { users } from "../../database/schema.js";

export const fields = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  email_verified: users.email_verified,
};
export type User = Pick<typeof users.$inferSelect, keyof typeof fields>;
export type Role = User["role"];

export function safeUser({
  id,
  name,
  email,
  role,
  email_verified,
}: User): User {
  return { id, name, email, role, email_verified };
}
export async function accountById(id: string) {
  const [account] = await db
    .select({
      ...fields,
      is_active: users.is_active,
      token_version: users.token_version,
    })
    .from(users)
    .where(eq(users.id, id));
  return account;
}
export async function updateName(id: string, name: string) {
  const [user] = await db
    .update(users)
    .set({ name })
    .where(and(eq(users.id, id), eq(users.is_active, true)))
    .returning(fields);
  return user;
}
