import type { RequestHandler } from "express";

export const logRequest: RequestHandler = (req, res, next) => {
  const started = performance.now();
  const { method, path } = req;

  res.once("close", () => {
    const duration = (performance.now() - started).toFixed(1);
    const status = res.writableFinished ? res.statusCode : "aborted";
    console.log(`${method} ${path} ${status} ${duration} ms`);
  });

  next();
};
