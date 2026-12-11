import { env } from "../config/env";
import { request } from "../desktop";
import { signOutLocal } from "@/app/stores/auth.store";
import { ApiError, type BackendErrorResponse } from "./client.type";

let isRefreshing = false;
let refreshPromise: Promise<void> | null = null;

type RequestOptions = RequestInit & {
  /** Abort the request after this many ms. Omit to disable. */
  timeoutMs?: number;
  /**
   * Skip the automatic 401 -> refresh -> retry flow for this call.
   * Use this where retrying after a refresh doesn't make sense
   * (e.g. the login call itself). Defaults to false (refresh enabled).
   */
  skipAuthRefresh?: boolean;
};

/**
 * @param TResponse  shape of a successful response body (whatever the
 *                   backend actually sends, including its own envelope)
 * @param TErrorBody shape of THIS endpoint's structured error body
 *                   (defaults to the app-wide BackendErrorResponse)
 */
export async function client<TResponse, TErrorBody = BackendErrorResponse>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  try {
    return await doRequest<TResponse, TErrorBody>(endpoint, options);
  } catch (err) {
    if (
      err instanceof ApiError &&
      err.httpStatus === 401 &&
      !options.skipAuthRefresh
    ) {
      if (!isRefreshing) {
        isRefreshing = true;
        refreshPromise = refreshTokenRequest().finally(() => {
          isRefreshing = false;
        });
      }

      try {
        await refreshPromise;
      } catch {
        // Refresh itself failed - session is dead. Surface the original 401.
        // isRefreshing has already been reset via .finally(), so the next
        // 401 anywhere in the app will correctly attempt a fresh refresh.
        signOutLocal();
        // Only force a hard navigation when the user is somewhere that needs a
        // session. On a public page (login, register) a
        // hard redirect would throw away where the user was — reloading
        // /register and landing on /login loses the page they asked for. The
        // route guard already sends anonymous users to /login on its own.
        if (requiresSession()) redirectToLogin();
        throw err;
      }

      return await doRequest<TResponse, TErrorBody>(endpoint, options);
    }

    throw err;
  }
}

async function doRequest<TResponse, TErrorBody>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<TResponse> {
  const { timeoutMs, ...init } = options;

  const timeoutController = timeoutMs ? new AbortController() : undefined;
  const timeoutId = timeoutController
    ? setTimeout(() => timeoutController.abort(), timeoutMs)
    : undefined;
  const signal =
    timeoutController && init.signal
      ? AbortSignal.any([init.signal, timeoutController.signal])
      : (timeoutController?.signal ?? init.signal);

  const isFormLike = init.body instanceof FormData || init.body instanceof Blob;

  let res: Response;
  try {
    res = await request(env.backend + endpoint, {
      ...init,
      // Always send cookies — the backend uses httpOnly `ielts_at` + `ielts_rt`.
      // Callers can still override `omit`/`same-origin` if they really need to.
      credentials: init.credentials ?? "include",
      headers: {
        ...(isFormLike ? {} : { "Content-Type": "application/json" }),
        ...init.headers,
      },
      signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    // Never got a response at all - offline, DNS, CORS, etc.
    throw new ApiError(
      err instanceof Error ? err.message : "Network error",
      0,
      undefined,
      true,
    );
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const body = data as { message?: string };
    throw new ApiError<TErrorBody>(
      body?.message || `API error: ${res.status}`,
      res.status,
      data as TErrorBody,
    );
  }

  // Whatever the backend sent, as-is - including its own envelope if it has
  // one. We don't add a second layer on top of that.
  return data as TResponse;
}

async function refreshTokenRequest(): Promise<void> {
  // The refresh cookie (ielts_rt) is scoped to /auth, so the browser sends
  // it automatically with credentials: "include".
  const res = await request(env.backend + "/auth/refresh", {
    method: "POST",
    credentials: "include",
  });

  if (!res.ok) {
    let errorData: unknown;
    try {
      errorData = await res.json();
    } catch {
      errorData = undefined;
    }
    throw new ApiError("Refresh token expired", res.status, errorData);
  }
}

/**
 * Routes that are meaningful without a session. A hard redirect away from one
 * of these would discard the page the user deliberately opened.
 *
 * Kept as literal prefixes rather than importing the router, which would be a
 * circular dependency (the router's guards call `fetchMe`, which uses this
 * client).
 */
const PUBLIC_PATH_PREFIXES = [
  "/login",
  "/register",
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** True when the current page is one that needs an authenticated session. */
function requiresSession(): boolean {
  return !isPublicPath(window.location.pathname);
}

/** Full-page redirect to avoid a circular dependency with the router. */
function redirectToLogin() {
  if (requiresSession()) {
    window.location.assign("/login");
  }
}

/** Type guard + generic assertion in one — gives fully typed `error.body`. */
export function isApiError<TBody = BackendErrorResponse>(
  error: unknown,
): error is ApiError<TBody> {
  return error instanceof ApiError;
}
