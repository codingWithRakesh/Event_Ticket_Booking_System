import { checkPostgres, db } from "./config/database.js";
import { checkRedis, redis } from "./config/redis.js";

async function reportRedis() {
  await checkRedis();
  const info = await redis.info();
  const metrics = new Map(
    info.split(/\r?\n/).map((line) => {
      const [name, value] = line.split(":");
      return [name, Number(value)] as const;
    }),
  );
  for (const name of [
    "used_memory",
    "connected_clients",
    "total_net_input_bytes",
    "total_net_output_bytes",
    "total_commands_processed",
  ]) {
    const value = metrics.get(name);
    console.log(name, Number.isFinite(value) ? value : "see Upstash Console");
  }
}

try {
  const checks = await Promise.allSettled([checkPostgres(), reportRedis()]);
  for (const [index, check] of checks.entries()) {
    if (check.status === "rejected") {
      console.error(
        index === 0
          ? "PostgreSQL check failed. Check DATABASE_URL and Neon access."
          : "Redis check failed. Check Upstash TCP credentials, TLS and INFO permissions.",
      );
      process.exitCode = 1;
    }
  }
} finally {
  redis.disconnect();
  await db.$client.end();
}
