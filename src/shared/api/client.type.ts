/**
 * Thrown for every failed request. Carries the HTTP status separately from
 * the backend's structured error body — neither silently overwrites the other.
 */
export class ApiError<TBody = BackendErrorResponse> extends Error {
  /** Raw HTTP status (400, 401, 500, ...). 0 = no response at all. */
  readonly httpStatus: number;
  /** Parsed JSON error body from the backend, if any. */
  readonly body?: TBody;
  /** True when thrown before any HTTP response (offline, DNS, CORS, timeout). */
  readonly isNetworkError: boolean;

  constructor(message: string, httpStatus: number, body?: TBody, isNetworkError = false) {
    super(message);
    this.name = "ApiError";
    this.httpStatus = httpStatus;
    this.body = body;
    this.isNetworkError = isNetworkError;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export interface BackendErrorResponse {
  message: string;
  [key: string]: unknown;
}
