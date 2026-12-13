import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { testNamespace } from "./load.js";
import { postgresOptions } from "./connections.js";
import * as schema from "../database/schema.js";

export function createDatabase(direct = false) {
  const config = postgresOptions(
    process.env.DATABASE_URL,
    direct || !!testNamespace,
  );
  if (testNamespace) config.options = "-c search_path=" + testNamespace;
  const pool = new pg.Pool({
    ...config,
    max: direct ? 1 : 10,
    // pg also applies this limit to requests waiting for a free pool client.
    connectionTimeoutMillis: direct ? 15000 : 60000,
  });
  pool.on("error", () => console.error("Idle PostgreSQL connection failed"));
  return drizzle(pool, { schema });
}

export const db = createDatabase();

export async function checkPostgres() {
  const client = await db.$client.connect();
  client.release();
  console.log("PostgreSQL connected");
}

export const transaction = db.transaction.bind(db);
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
