import { drizzle } from "drizzle-orm/node-postgres";
import { migrate as migrateDrizzle } from "drizzle-orm/node-postgres/migrator";
import { eq, sql } from "drizzle-orm";
import { pgSchema, text } from "drizzle-orm/pg-core";
import type { db } from "../config/database.js";

const settings = pgSchema("pg_catalog").table("pg_settings", {
  name: text(),
  setting: text(),
});

export async function migrate(database: typeof db, testSchema?: string) {
  const client = await database.$client.connect();
  try {
    const session = drizzle(client);
    // Keep the lock on one direct Neon connection across Drizzle's migration transaction.
    const [config] = await session
      .select({ path: settings.setting, lock: sql`pg_advisory_lock(70982211)` })
      .from(settings)
      .where(eq(settings.name, "search_path"));
    if (testSchema && config?.path !== testSchema)
      throw new Error("Test schema isolation failed");
    await migrateDrizzle(session, {
      migrationsFolder: "src/database/migrations",
      migrationsSchema: testSchema ?? "drizzle",
    });
  } finally {
    // Closing the physical session releases its advisory lock on every exit path.
    client.release(true);
  }
}
