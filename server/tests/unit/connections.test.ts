import { expect, it } from "vitest";
import pg from "pg";
import { postgresOptions, redisOptions } from "../../src/config/connections.js";

const database =
  "postgresql://test:unit%40test@ep-demo-pooler.region.neon.tech/tickets?sslmode=require&channel_binding=require";
it("uses the pooler and derives a direct endpoint from the same URL", () => {
  const runtime = new pg.Client(postgresOptions(database));
  expect(runtime.host).toBe("ep-demo-pooler.region.neon.tech");
  expect(runtime.ssl).toBeTruthy();
  expect(runtime.ssl).not.toMatchObject({ rejectUnauthorized: false });
  expect(runtime.password).toBe("unit@test");
  const direct = new pg.Client(postgresOptions(database, true));
  expect(direct.host).toBe("ep-demo.region.neon.tech");
  expect(direct.database).toBe("tickets");
});
it("preserves direct hosts and refuses insecure database settings", () => {
  const direct = database.replace("-pooler", "");
  expect(new pg.Client(postgresOptions(direct, true)).host).toBe(
    "ep-demo.region.neon.tech",
  );
  expect(() =>
    postgresOptions(database.replace("sslmode=require", "sslmode=disable")),
  ).toThrow(/sslmode/);
});
it("uses TLS and decodes the Redis password once", () => {
  const host = "sample.upstash.io";
  expect(
    redisOptions("rediss://default:a%3Ab%40%252F@sample.upstash.io:6380/0"),
  ).toMatchObject({
    host,
    port: 6380,
    username: "default",
    password: "a:b@%2F",
    tls: { servername: host, rejectUnauthorized: true },
  });
});
it("rejects invalid Redis endpoints without leaking credentials", () => {
  for (const REDIS_URL of [
    "https://example.upstash.io/secret-marker",
    "redis://default:secret-marker@example.upstash.io",
    "rediss://example.upstash.io",
    "",
  ]) {
    expect(() => redisOptions(REDIS_URL)).toThrow(
      /^(?!.*secret-marker).*REDIS_URL/,
    );
  }
});
