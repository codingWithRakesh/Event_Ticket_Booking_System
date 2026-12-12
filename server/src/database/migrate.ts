import { createDatabase } from "../config/database.js";
import { migrate } from "./migrations.js";

const database = createDatabase(true);
try {
  await migrate(database);
  console.log("Database migrations current");
} catch {
  console.error(
    "Migration failed. Check the Neon direct endpoint, database permissions and migration files.",
  );
  process.exitCode = 1;
} finally {
  await database.$client.end();
}
