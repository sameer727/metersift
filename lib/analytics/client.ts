"use client";

const SESSION_KEY = "metersift:sid";

function getSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let sid = window.localStorage.getItem(SESSION_KEY);
    if (!sid || !/^[a-zA-Z0-9_-]{8,64}$/.test(sid)) {
      sid =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

/** Fire-and-forget anonymous product analytics. Never blocks the UI. */
export function trackEvent(
  eventName: string,
  properties?: Record<string, string | number | boolean>,
): void {
  const sid = getSessionId();
  if (!sid) return;
  try {
    void fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ anonymousSessionId: sid, eventName, properties }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // analytics must never break the product
  }
}
