import express from "express";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { handleError } from "../../src/middleware/error.middleware.js";

const timeout = new Error("timeout exceeded when trying to connect");

it.each([
  [timeout, 503],
  [new Error("Private query details", { cause: timeout }), 503],
  [new Error("Private query details"), 500],
] as const)("handles %s with HTTP %i", async (error, status) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const app = express();
    app.get("/", (_req, _res, next) => next(error));
    app.use(handleError);
    const response = await request(app).get("/").expect(status);
    expect(response.body.success).toBe(false);
    expect(response.text).not.toContain("Private query details");
    expect(JSON.stringify(log.mock.calls)).not.toContain(
      "Private query details",
    );
  } finally {
    log.mockRestore();
  }
});
