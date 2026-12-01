/** An expected failure with a stable code that API routes turn into a JSON error response. */
export class ServiceError extends Error {
  constructor(
    readonly code: string,
    readonly status: 400 | 401 | 403 | 404 | 409 | 502 | 503,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ServiceError";
  }
}
