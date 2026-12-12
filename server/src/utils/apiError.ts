export class ApiError extends Error {
  readonly data = null;
  readonly success = false;

  constructor(
    readonly statusCode: number,
    message = "Something went wrong",
    readonly errors: unknown[] = [],
    stack = "",
  ) {
    super(message);
    if (stack) this.stack = stack;
    else Error.captureStackTrace(this, this.constructor);
  }
}
