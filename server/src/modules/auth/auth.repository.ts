import { and, eq } from "drizzle-orm";
import { db } from "../../config/database.js";
import { users } from "../../database/schema.js";
import { fields, type Role } from "../users/user.repository.js";

export async function findAccount(email: string, database = db) {
  const [account] = await database
    .select({
      ...fields,
      password_hash: users.password_hash,
      is_active: users.is_active,
      token_version: users.token_version,
    })
    .from(users)
    .where(eq(users.email, email));
  return account;
}

export async function pendingUserId(email: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.email, email),
        eq(users.is_active, true),
        eq(users.email_verified, false),
      ),
    );
    
  return user?.id;
}

export async function createAccount(name: string, email: string, hash: string, role: Role, database = db) {
  const [account] = await database
    .insert(users)
    .values({
      name,
      email,
      password_hash: hash,
      role,
      email_verified: role === "ADMIN",
    })
    .onConflictDoNothing({ target: users.email })
    .returning(fields);

  return account;
}
export async function markVerified(id: string) {
  const [account] = await db
    .update(users)
    .set({ email_verified: true })
    .where(and(eq(users.id, id), eq(users.is_active, true)))
    .returning(fields);

  return account;
}
