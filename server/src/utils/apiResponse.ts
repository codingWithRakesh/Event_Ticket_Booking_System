export class ApiResponse<T = unknown> {
  readonly success: boolean;

  constructor(
    readonly statusCode: number,
    readonly data: T,
    readonly message = "success",
  ) {
    this.success = statusCode < 400;
  }
}
