import { isApiError } from "./client";

/**
 * One place to turn ANY caught error into a human-readable message.
 * Priority: network failure -> HTTP status bucket -> backend message -> fallback.
 */
export function getErrorMessage(error: unknown): string {
  if (!isApiError(error)) return "Something went wrong";
  if (error.isNetworkError) return "Network error. Check your connection.";

  switch (error.httpStatus) {
    case 400:
      return error.body?.message ?? "Invalid request";
    case 401:
      return "Invalid email or password";
    case 403:
      // Some 403s carry a message a candidate can act on ("Time limit
      // exceeded", "This assessment was cancelled") while guard denials send
      // bare NestJS defaults ("Forbidden", "Forbidden resource") that would
      // read as gibberish. Pass the meaningful ones through.
      {
        const message = error.body?.message;
        const bare =
          !message || message === "Forbidden" || message === "Forbidden resource";
        return bare ? "You don't have permission for this action" : message;
      }
    case 404:
      return "Not found";
    case 409:
      return error.body?.message ?? "Already exists";
    case 500:
      return "Server error. Try again later.";
    default:
      return error.body?.message ?? "Something went wrong";
  }
}
