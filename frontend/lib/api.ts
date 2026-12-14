export type ApiFieldError = { field: string; message: string };
export type ApiErrorKind =
  | "network"
  | "offline"
  | "timeout"
  | "auth"
  | "csrf"
  | "validation"
  | "rate_limit"
  | "locked"
  | "not_found"
  | "server"
  | "unavailable"
  | "http";

type ApiErrorInit = {
  kind?: ApiErrorKind;
  errors?: ApiFieldError[];
  headers?: Headers;
  requestId?: string;
  retryAfter?: number;
  detail?: string;
  cause?: unknown;
};

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;
  errors?: ApiFieldError[];
  headers?: Headers;
  requestId?: string;
  retryAfter?: number;
  detail?: string;
  cause?: unknown;

  constructor(status: number, message: string, init: ApiErrorInit | ApiFieldError[] = {}, headers?: Headers) {
    // Keep the historical positional signature (status, message, errors, headers) working.
    const opts: ApiErrorInit = Array.isArray(init) ? { errors: init, headers } : init;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.kind = opts.kind ?? "http";
    this.errors = opts.errors;
    this.headers = opts.headers ?? headers;
    this.requestId = opts.requestId;
    this.retryAfter = opts.retryAfter;
    this.detail = opts.detail;
    this.cause = opts.cause;
  }
}

const cookie = (name: string) =>
  typeof document === "undefined" ? "" : document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.split("=")[1] ?? "";

let refreshing: Promise<boolean> | null = null;

async function refresh(): Promise<boolean> {
  refreshing ??= fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
    headers: { "X-CSRF-Token": cookie("lg_csrf") },
  })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => (refreshing = null), 0);
    });
  return refreshing;
}

function fieldErrorsFromDetail(detail: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(detail)) return undefined;
  const out = detail.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const loc = Array.isArray((item as any).loc) ? (item as any).loc.filter((p: unknown) => p !== "body" && p !== "query" && p !== "path") : [];
    const field = loc.length ? loc.map(String).join(".") : "form";
    const message = typeof (item as any).msg === "string" ? (item as any).msg : "Invalid value";
    return [{ field, message }];
  });
  return out.length ? out : undefined;
}

function retrySeconds(headers: Headers): number | undefined {
  const raw = headers.get("retry-after");
  if (!raw) return undefined;
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  const date = Date.parse(raw);
  if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

function requestId(headers: Headers): string | undefined {
  return headers.get("x-request-id") ?? headers.get("x-correlation-id") ?? undefined;
}

function messageForStatus(status: number, detail: string, headers: Headers, path: string): { message: string; kind: ApiErrorKind } {
  const retry = retrySeconds(headers);
  switch (status) {
    case 400:
      return { message: detail || "The request could not be processed. Check the form and try again.", kind: "http" };
    case 401:
      if (path.startsWith("/auth/login")) return { message: "Invalid email or password.", kind: "auth" };
      if (/session/i.test(detail)) return { message: "Your session has expired. Please sign in again.", kind: "auth" };
      if (/credential/i.test(detail)) return { message: "Invalid email or password.", kind: "auth" };
      return { message: detail || "You need to sign in to continue.", kind: "auth" };
    case 403:
      if (/csrf/i.test(detail)) return { message: "Your session security token expired. Refresh the page and try again.", kind: "csrf" };
      if (/origin/i.test(detail)) return { message: "This request was blocked for security reasons. Refresh the page and try again.", kind: "csrf" };
      return { message: detail || "You do not have permission to perform this action.", kind: "http" };
    case 404:
      return { message: detail || "That item could not be found.", kind: "not_found" };
    case 409:
      return { message: detail || "That change conflicts with the current state. Refresh and try again.", kind: "http" };
    case 422:
      return { message: detail || "Please check the highlighted fields and try again.", kind: "validation" };
    case 423:
      return { message: detail || "This account is temporarily locked. Try again shortly.", kind: "locked" };
    case 429:
      return {
        message: retry
          ? `Too many attempts. Try again in ${retry} second${retry === 1 ? "" : "s"}.`
          : detail || "Too many requests. Wait a moment and try again.",
        kind: "rate_limit",
      };
    case 502:
    case 503:
    case 504:
      return {
        message: detail || "The server is starting up or temporarily unavailable. Please try again in a moment.",
        kind: "unavailable",
      };
    default:
      if (status >= 500) {
        return {
          message: detail || "Something went wrong on our end. Please try again — the request ID below helps us trace it.",
          kind: "server",
        };
      }
      return { message: detail || `The server rejected the request (HTTP ${status}). Please try again.`, kind: "http" };
  }
}

async function readError(res: Response, path: string): Promise<ApiError> {
  const headers = res.headers;
  const reqId = requestId(headers);
  const retry = retrySeconds(headers);
  let detail = "";
  let parsed: unknown = null;
  const contentType = headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) parsed = await res.json();
    else {
      const text = await res.text();
      if (text && text.length < 400 && !text.trimStart().startsWith("<")) detail = text.trim();
    }
  } catch {
    // A proxy error page or truncated body is not JSON; fall through to the status-based message.
  }

  let fields: ApiFieldError[] | undefined;
  if (parsed && typeof parsed === "object") {
    const body = parsed as Record<string, unknown>;
    if (typeof body.detail === "string") detail = body.detail;
    else if (body.detail !== undefined) fields = fieldErrorsFromDetail(body.detail);
    if (!detail && typeof body.message === "string") detail = body.message;
    if (!detail && fields?.length) detail = "Please check the highlighted fields and try again.";
  }

  const mapped = messageForStatus(res.status, detail, headers, path);
  return new ApiError(res.status, mapped.message, {
    kind: mapped.kind,
    errors: fields,
    headers,
    requestId: reqId,
    retryAfter: retry,
    detail: detail || undefined,
  });
}

function networkError(err: unknown, path: string): ApiError {
  const isAbort = err instanceof DOMException && err.name === "AbortError";
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const message = isAbort
    ? "The request timed out. The server may be starting up — please try again."
    : offline
      ? "You are offline. Check your connection and try again."
      : "Cannot reach the server. Check your connection and try again.";
  return new ApiError(0, message, {
    kind: isAbort ? "timeout" : offline ? "offline" : "network",
    detail: path,
    cause: err,
  });
}

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; form?: FormData; raw?: boolean; params?: Record<string, any>; timeoutMs?: number } = {},
  retried = false,
): Promise<T> {
  const qs = opts.params
    ? "?" +
      new URLSearchParams(
        Object.entries(opts.params)
          .filter(([, v]) => v !== undefined && v !== "" && v !== null)
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : "";
  const method = opts.method ?? "GET";
  const headers: Record<string, string> = {};
  if (method !== "GET")
    headers["X-CSRF-Token"] = cookie("lg_csrf");
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opts.timeoutMs ?? 60000);
  let res: Response;
  try {
    res = await fetch(`/api${path}${qs}`, { method, headers, body, credentials: "include", signal: controller.signal });
  } catch (err) {
    const apiErr = networkError(err, path);
    if (process.env.NODE_ENV !== "production") console.error(`[api] ${method} /api${path} failed`, apiErr, err);
    throw apiErr;
  } finally {
    clearTimeout(timeout);
  }

  if (res.status === 401 && !retried && !path.startsWith("/auth/login") && !path.startsWith("/auth/refresh") && (await refresh()))
    return api<T>(path, opts, true);

  if (!res.ok) {
    const apiErr = await readError(res, path);
    // Full diagnostics in development only; never link to raw response bodies in the UI.
    if (process.env.NODE_ENV !== "production") {
      console.error(`[api] ${method} /api${path} -> ${res.status}`, {
        requestId: apiErr.requestId,
        message: apiErr.message,
        detail: apiErr.detail,
        fields: apiErr.errors,
      });
    }
    throw apiErr;
  }

  if (opts.raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    if (process.env.NODE_ENV !== "production") console.error(`[api] ${method} /api${path} returned non-JSON success body`, text.slice(0, 300));
    throw new ApiError(res.status, "The server returned an unexpected response. Please try again.", {
      kind: "server",
      headers: res.headers,
      requestId: requestId(res.headers),
    });
  }
}

export async function download(path: string, filename?: string) {
  const res = await api<Response>(path, { raw: true });
  const blob = await res.blob();
  const cd = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename ?? cd ?? "download";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
