import { NextResponse } from "next/server";

export const JSON_BODY_LIMITS = {
  default: 32_000,
  audit: 100_000,
} as const;

export function jsonOk<T>(body: T, status = 200, headers?: Record<string, string>): NextResponse {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json(
    { ok: false, error: { code, message, ...extra } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function rateLimitHeaders(decision: {
  limit: number;
  remaining: number;
  resetAtMs: number;
}): Record<string, string> {
  return {
    "X-RateLimit-Limit": String(decision.limit),
    "X-RateLimit-Remaining": String(decision.remaining),
    "X-RateLimit-Reset": String(Math.ceil(decision.resetAtMs / 1000)),
  };
}

export function rateLimitedResponse(
  decision: {
    limit: number;
    remaining: number;
    resetAtMs: number;
  },
  message = "Too many requests. Please try again shortly.",
): NextResponse {
  const retryAfterSeconds = Math.max(1, Math.ceil((decision.resetAtMs - Date.now()) / 1000));
  return NextResponse.json(
    { ok: false, error: { code: "rate_limited", message } },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(retryAfterSeconds),
        ...rateLimitHeaders(decision),
      },
    },
  );
}

export type BodyReadResult = { ok: true; data: unknown } | { ok: false; response: NextResponse };

/** Reads a JSON request body with a hard size limit. */
export async function readJsonBody(
  request: Request,
  maxBytes: number = JSON_BODY_LIMITS.default,
): Promise<BodyReadResult> {
  // CSRF hardening: only JSON bodies are accepted (a cross-origin fetch with
  // Content-Type: application/json triggers a CORS preflight, which this API
  // never answers), and any browser-supplied Origin must be same-host.
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(contentType)) {
    return {
      ok: false,
      response: jsonError(415, "unsupported_media_type", "Send Content-Type: application/json."),
    };
  }
  const origin = request.headers.get("origin");
  if (origin !== null) {
    // Compare against the Host header the browser actually addressed: Next.js
    // can normalise request.url to an internal origin (e.g. localhost) that
    // differs from the public host (e.g. 127.0.0.1 or a custom domain).
    let sameHost = false;
    try {
      const expectedHost = request.headers.get("host") ?? new URL(request.url).host;
      sameHost = new URL(origin).host === expectedHost;
    } catch {
      sameHost = false;
    }
    if (!sameHost) {
      return {
        ok: false,
        response: jsonError(403, "csrf_origin_mismatch", "Cross-origin requests are not allowed."),
      };
    }
  }

  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > maxBytes) {
    return {
      ok: false,
      response: jsonError(413, "payload_too_large", `Request body exceeds ${maxBytes} bytes.`),
    };
  }
  let text: string;
  try {
    text = await request.text();
  } catch {
    return { ok: false, response: jsonError(400, "invalid_body", "Could not read request body.") };
  }
  if (text.length > maxBytes) {
    return {
      ok: false,
      response: jsonError(413, "payload_too_large", `Request body exceeds ${maxBytes} bytes.`),
    };
  }
  if (text.trim().length === 0) {
    return { ok: false, response: jsonError(400, "empty_body", "Request body is required.") };
  }
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      response: jsonError(400, "invalid_json", "Request body must be valid JSON."),
    };
  }
}
