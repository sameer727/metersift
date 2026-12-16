import { describe, expect, it } from "vitest";

import { readJsonBody } from "@/lib/api/http";

function post(headers: Record<string, string>, body = '{"a":1}'): Request {
  return new Request("https://metersift.example/api/leads", {
    method: "POST",
    headers,
    body,
  });
}

describe("readJsonBody CSRF and abuse guards", () => {
  it("accepts same-host JSON requests with or without an Origin header", async () => {
    const noOrigin = await readJsonBody(post({ "content-type": "application/json" }));
    expect(noOrigin.ok).toBe(true);
    if (noOrigin.ok) expect(noOrigin.data).toEqual({ a: 1 });

    const sameOrigin = await readJsonBody(
      post({
        "content-type": "application/json; charset=utf-8",
        origin: "https://metersift.example",
      }),
    );
    expect(sameOrigin.ok).toBe(true);

    // Next.js can normalise request.url to a different internal host; the Host
    // header the browser addressed is the source of truth.
    const proxied = new Request("http://localhost:3000/api/leads", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "metersift.example",
        origin: "https://metersift.example",
      },
      body: "{}",
    });
    expect((await readJsonBody(proxied)).ok).toBe(true);
  });

  it("rejects non-JSON content types (blocks simple cross-origin form/text posts)", async () => {
    for (const contentType of [
      "text/plain",
      "application/x-www-form-urlencoded",
      "multipart/form-data",
      "",
    ]) {
      const result = await readJsonBody(post({ "content-type": contentType }));
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.response.status).toBe(415);
    }
    const missing = await readJsonBody(post({}));
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.response.status).toBe(415);
  });

  it("rejects cross-origin and null origins with 403", async () => {
    const cross = await readJsonBody(
      post({ "content-type": "application/json", origin: "https://evil.example" }),
    );
    expect(cross.ok).toBe(false);
    if (!cross.ok) {
      expect(cross.response.status).toBe(403);
      const body = (await cross.response.json()) as { error: { code: string } };
      expect(body.error.code).toBe("csrf_origin_mismatch");
    }

    const nullOrigin = await readJsonBody(
      post({ "content-type": "application/json", origin: "null" }),
    );
    expect(nullOrigin.ok).toBe(false);
    if (!nullOrigin.ok) expect(nullOrigin.response.status).toBe(403);
  });

  it("enforces body size limits before and after reading, and rejects bad JSON", async () => {
    const big = await readJsonBody(
      post({ "content-type": "application/json", "content-length": "999999" }),
    );
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.response.status).toBe(413);

    const tooLong = await readJsonBody(
      post({ "content-type": "application/json" }, JSON.stringify({ a: "x".repeat(200) })),
      50,
    );
    expect(tooLong.ok).toBe(false);
    if (!tooLong.ok) expect(tooLong.response.status).toBe(413);

    const badJson = await readJsonBody(post({ "content-type": "application/json" }, "{not json"));
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.response.status).toBe(400);

    const empty = await readJsonBody(post({ "content-type": "application/json" }, "   "));
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.response.status).toBe(400);
  });
});
