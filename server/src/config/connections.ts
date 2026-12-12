import type { PoolConfig } from "pg";
import { z } from "zod";

export function postgresOptions(
  value: string | undefined,
  direct = false,
): PoolConfig {
  if (!value || !URL.canParse(value)) throw new Error("Check DATABASE_URL");
  const url = new URL(value);
  if (
    !/^postgres(ql)?:$/.test(url.protocol) ||
    !url.hostname ||
    url.pathname.length < 2 ||
    !url.username ||
    !url.password ||
    url.hash
  )
    throw new Error("Use a complete Neon PostgreSQL connection string");

  if (direct) url.hostname = url.hostname.replace(/^([^.]+)-pooler\./, "$1.");

  const mode = url.searchParams.get("sslmode");
  if (mode && mode !== "require" && mode !== "verify-full") {
    throw new Error("Use sslmode=require or verify-full for Neon");
  }
  url.searchParams.set("sslmode", "verify-full");

  return {
    connectionString: url.toString(),
    enableChannelBinding: true,
    max: direct ? 1 : 5,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: 15000,
    keepAlive: true,
  };
}

export function redisOptions(value: string | undefined) {
  if (!value || !URL.canParse(value)) throw new Error("Check REDIS_URL");
  const url = new URL(value);
  if (
    url.protocol !== "rediss:" ||
    !["", "/", "/0"].includes(url.pathname) ||
    url.search ||
    url.hash ||
    !url.password ||
    url.port === "0" ||
    !z.hostname().safeParse(url.hostname).success
  )
    throw new Error("REDIS_URL must be a rediss:// TCP URL with a password");

  try {
    return {
      host: url.hostname,
      port: Number(url.port || 6379),
      username: decodeURIComponent(url.username) || "default",
      password: decodeURIComponent(url.password),
      tls: { servername: url.hostname, rejectUnauthorized: true },
      connectTimeout: 10000,
      retryStrategy(attempt: number) {
        const backoff = Math.min(500 * 2 ** (attempt - 1), 30000);
        return backoff + Math.floor(Math.random() * 250);
      },
    };
  } catch {
    throw new Error("Check percent encoding in REDIS_URL");
  }
}
