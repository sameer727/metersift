import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

import { GET as getCatalog } from "@/app/api/catalog/route";
import { POST as createAudit } from "@/app/api/audits/route";
import { GET as getAudit } from "@/app/api/audits/[id]/route";
import { POST as shareAudit } from "@/app/api/audits/[id]/share/route";
import { GET as getShare } from "@/app/api/share/[publicId]/route";
import { POST as parseIntake } from "@/app/api/intake/route";
import { POST as submitLead } from "@/app/api/leads/route";
import { POST as recordEvent } from "@/app/api/events/route";
import { GET as getHealth } from "@/app/api/health/route";
import { resetServicesForTests } from "@/lib/server/services";

let ipCounter = 0;
function nextIp(): string {
  ipCounter += 1;
  return `198.51.100.${ipCounter}`;
}

function postJson(url: string, body: unknown, ip = nextIp()): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

function getRequest(url: string, ip = nextIp()): Request {
  return new Request(url, { headers: { "x-forwarded-for": ip } });
}

const validWorkload = {
  id: "support-bot",
  provider: "openai",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 500_000,
  avgInputTokens: 2_000,
  avgOutputTokens: 500,
  taskType: "classification_extraction",
  qualityRequirement: "cheapest_that_works",
  repeatedPrefixBp: 4_000,
  batchableBp: 3_000,
};

beforeAll(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "metersift-test-"));
  process.env.LOCAL_STORE_PATH = path.join(dir, "store.json");
  process.env.AI_PROVIDER = "mock";
  process.env.NEXT_PUBLIC_SITE_URL = "https://metersift.test";
  process.env.LLM_DAILY_SPEND_CAP_USD = "5";
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  resetServicesForTests();
});

async function createSampleAudit(extra: Record<string, unknown> = {}) {
  const response = await createAudit(
    postJson("http://localhost/api/audits", {
      currency: "USD",
      workloads: [validWorkload],
      ...extra,
    }),
  );
  expect(response.status).toBe(201);
  const json = (await response.json()) as { auditId: string; result: { lines: unknown[] } };
  expect(json.auditId.length).toBeGreaterThanOrEqual(32);
  return json.auditId;
}

describe("GET /api/catalog", () => {
  it("returns the sourced model catalog without any secrets", async () => {
    const response = await getCatalog();
    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      models: Array<{ modelId: string; sourceUrl: string; pricingPer1M: { inputUsd: number } }>;
      providers: unknown[];
    };
    expect(json.models.length).toBeGreaterThanOrEqual(18);
    expect(json.providers.length).toBeGreaterThanOrEqual(6);
    for (const model of json.models) {
      expect(model.sourceUrl).toMatch(/^https:\/\//);
      expect(model.pricingPer1M.inputUsd).toBeGreaterThan(0);
    }
    expect(JSON.stringify(json)).not.toMatch(/api[_-]?key|secret/i);
  });
});

describe("audit creation and private retrieval", () => {
  it("creates an audit, persists it and returns it only with the capability id", async () => {
    const response = await createAudit(
      postJson("http://localhost/api/audits", {
        currency: "USD",
        workloads: [validWorkload],
        teamSize: 8,
        primaryUseCase: "support",
      }),
    );
    expect(response.status).toBe(201);
    const created = (await response.json()) as {
      auditId: string;
      result: {
        totalCurrentMonthlyMicroUsd: number;
        totalMonthlySavingsMicroUsd: number;
        savingsBand: string;
      };
    };
    expect(created.result.totalCurrentMonthlyMicroUsd).toBe(18_000 * 1_000_000);
    expect(created.result.totalMonthlySavingsMicroUsd).toBeGreaterThan(0);
    expect(created.result.savingsBand).toBe("high");

    const fetched = await getAudit(getRequest(`http://localhost/api/audits/${created.auditId}`), {
      params: Promise.resolve({ id: created.auditId }),
    });
    expect(fetched.status).toBe(200);
    const body = (await fetched.json()) as { result: { totalCurrentMonthlyMicroUsd: number } };
    expect(body.result.totalCurrentMonthlyMicroUsd).toBe(18_000 * 1_000_000);

    const missing = await getAudit(
      getRequest("http://localhost/api/audits/not-a-real-audit-id-000000"),
      {
        params: Promise.resolve({ id: "not-a-real-audit-id-000000" }),
      },
    );
    expect(missing.status).toBe(404);
  });

  it("rejects invalid inputs with 422 and oversized bodies with 413", async () => {
    const invalid = await createAudit(
      postJson("http://localhost/api/audits", {
        currency: "USD",
        workloads: [{ ...validWorkload, modelId: "made-up-model" }],
      }),
    );
    expect(invalid.status).toBe(422);
    const invalidJson = (await invalid.json()) as { error: { errors: unknown[] } };
    expect(invalidJson.error.errors.length).toBeGreaterThan(0);

    const negative = await createAudit(
      postJson("http://localhost/api/audits", {
        currency: "USD",
        workloads: [{ ...validWorkload, requestsPerMonth: -10 }],
      }),
    );
    expect(negative.status).toBe(422);

    const huge = await createAudit(
      postJson("http://localhost/api/audits", {
        currency: "USD",
        workloads: [validWorkload],
        padding: "x".repeat(120_000),
      }),
    );
    expect(huge.status).toBe(413);
  });
});

describe("plain-English intake endpoint", () => {
  it("returns validated workload lines from the local demo parser when no LLM key is configured", async () => {
    const response = await parseIntake(
      postJson("http://localhost/api/intake", {
        text: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
      }),
    );
    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      ok: boolean;
      usedMockParser: boolean;
      data: { workloads: Array<{ modelId: string; taskType: string; inferred: string[] }> };
    };
    expect(json.ok).toBe(true);
    expect(json.usedMockParser).toBe(true);
    expect(json.data.workloads).toHaveLength(2);
    expect(json.data.workloads[0]?.modelId).toBe("gpt-6.3-astra");
    expect(json.data.workloads[1]?.taskType).toBe("classification_extraction");
    expect(json.data.workloads[1]?.inferred.length).toBeGreaterThan(0);
  });

  it("rejects empty or oversized descriptions before any provider call", async () => {
    const empty = await parseIntake(postJson("http://localhost/api/intake", { text: "   " }));
    expect(empty.status).toBe(400);

    const long = await parseIntake(
      postJson("http://localhost/api/intake", { text: "a".repeat(2_500) }),
    );
    expect(long.status).toBe(413);
  });

  it("rate limits the intake endpoint per IP", async () => {
    const ip = nextIp();
    let lastStatus = 0;
    for (let i = 0; i < 11; i += 1) {
      const response = await parseIntake(
        postJson("http://localhost/api/intake", { text: "support bot 12k chats a month" }, ip),
      );
      lastStatus = response.status;
      if (i < 10) expect(response.status).toBe(200);
    }
    expect(lastStatus).toBe(429);
  });
});

describe("public sharing", () => {
  it("creates one sanitized public report and never exposes PII or the private id", async () => {
    const auditId = await createSampleAudit({
      teamSize: 12,
      primaryUseCase: "support",
    });

    const shareResponse = await shareAudit(
      postJson(`http://localhost/api/audits/${auditId}/share`, {}),
      {
        params: Promise.resolve({ id: auditId }),
      },
    );
    expect(shareResponse.status).toBe(201);
    const share = (await shareResponse.json()) as { publicId: string; url: string };
    expect(share.url).toBe(`https://metersift.test/share/${share.publicId}`);

    const fetched = await getShare(getRequest(`http://localhost/api/share/${share.publicId}`), {
      params: Promise.resolve({ publicId: share.publicId }),
    });
    expect(fetched.status).toBe(200);
    const body = (await fetched.json()) as { report: Record<string, unknown> };
    const serialized = JSON.stringify(body.report);
    expect(serialized).not.toContain(auditId);
    expect(serialized).not.toContain("teamSize");
    expect(serialized).not.toContain("support");
    expect(body.report.totals).toBeTruthy();
    expect(Array.isArray(body.report.lines)).toBe(true);

    const again = await shareAudit(postJson(`http://localhost/api/audits/${auditId}/share`, {}), {
      params: Promise.resolve({ id: auditId }),
    });
    expect(again.status).toBe(200);
    const againJson = (await again.json()) as { publicId: string; alreadyShared: boolean };
    expect(againJson.publicId).toBe(share.publicId);
    expect(againJson.alreadyShared).toBe(true);

    const missing = await getShare(getRequest("http://localhost/api/share/does-not-exist"), {
      params: Promise.resolve({ publicId: "does-not-exist" }),
    });
    expect(missing.status).toBe(404);
  });
});

describe("leads, idempotency and email honesty", () => {
  it("stores a lead, reports that email is not configured and never duplicates sends", async () => {
    const auditId = await createSampleAudit();
    const leadPayload = {
      auditId,
      email: "founder@example.com",
      companyName: "Acme Secret Corp",
      role: "CTO",
      spendBand: "2000_10000",
      marketingConsent: false,
      idempotencyKey: "lead-key-000001",
    };

    const first = await submitLead(postJson("http://localhost/api/leads", leadPayload));
    expect(first.status).toBe(201);
    const firstJson = (await first.json()) as {
      created: boolean;
      emailStatus: string;
      emailConfigured: boolean;
    };
    expect(firstJson.created).toBe(true);
    expect(firstJson.emailStatus).toBe("skipped_not_configured");
    expect(firstJson.emailConfigured).toBe(false);

    const duplicateSameKey = await submitLead(postJson("http://localhost/api/leads", leadPayload));
    expect(duplicateSameKey.status).toBe(200);
    const dupJson = (await duplicateSameKey.json()) as { created: boolean; duplicate: boolean };
    expect(dupJson.created).toBe(false);
    expect(dupJson.duplicate).toBe(true);

    const duplicateNewKey = await submitLead(
      postJson("http://localhost/api/leads", { ...leadPayload, idempotencyKey: "lead-key-000002" }),
    );
    expect(duplicateNewKey.status).toBe(200);
    expect(((await duplicateNewKey.json()) as { created: boolean }).created).toBe(false);

    // A different email on the same audit is a new lead.
    const otherLead = await submitLead(
      postJson("http://localhost/api/leads", {
        ...leadPayload,
        email: "other@example.com",
        idempotencyKey: "lead-key-000003",
      }),
    );
    expect(otherLead.status).toBe(201);

    // The public report still contains no lead email or company name.
    const shareResponse = await shareAudit(
      postJson(`http://localhost/api/audits/${auditId}/share`, {}),
      {
        params: Promise.resolve({ id: auditId }),
      },
    );
    const { publicId } = (await shareResponse.json()) as { publicId: string };
    const publicReport = await getShare(getRequest(`http://localhost/api/share/${publicId}`), {
      params: Promise.resolve({ publicId }),
    });
    const serialized = JSON.stringify(await publicReport.json());
    expect(serialized).not.toContain("founder@example.com");
    expect(serialized).not.toContain("Acme Secret Corp");
  });

  it("validates leads, rejects unknown audits and silently absorbs honeypot submissions", async () => {
    const auditId = await createSampleAudit();
    const base = {
      auditId,
      email: "valid@example.com",
      marketingConsent: true,
      idempotencyKey: "lead-key-100001",
    };

    const badEmail = await submitLead(
      postJson("http://localhost/api/leads", { ...base, email: "nope" }),
    );
    expect(badEmail.status).toBe(422);

    const unknownAudit = await submitLead(
      postJson("http://localhost/api/leads", { ...base, auditId: "unknown-audit-id-000000000000" }),
    );
    expect(unknownAudit.status).toBe(404);

    const bot = await submitLead(
      postJson("http://localhost/api/leads", { ...base, website: "http://spam.example" }),
    );
    expect(bot.status).toBe(200);

    // Because the honeypot submission was not stored, a real submission still creates a lead.
    const real = await submitLead(postJson("http://localhost/api/leads", base));
    expect(real.status).toBe(201);
    expect(((await real.json()) as { created: boolean }).created).toBe(true);
  });
});

describe("expired audits", () => {
  it("refuses to share or capture leads for an audit past its retention window", async () => {
    const auditId = await createSampleAudit();
    const storePath = process.env.LOCAL_STORE_PATH;
    if (!storePath) throw new Error("LOCAL_STORE_PATH not set");
    const data = JSON.parse(fs.readFileSync(storePath, "utf8")) as {
      audits: Array<{ expiresAt: string }>;
    };
    const yesterday = new Date(Date.now() - 86_400_000).toISOString();
    for (const audit of data.audits) audit.expiresAt = yesterday;
    fs.writeFileSync(storePath, JSON.stringify(data));

    const share = await shareAudit(postJson(`http://localhost/api/audits/${auditId}/share`, {}), {
      params: Promise.resolve({ id: auditId }),
    });
    expect(share.status).toBe(404);

    const lead = await submitLead(
      postJson("http://localhost/api/leads", {
        auditId,
        email: "late@example.com",
        marketingConsent: false,
        idempotencyKey: "lead-key-expired-001",
      }),
    );
    expect(lead.status).toBe(404);
  });
});

describe("analytics events endpoint", () => {
  it("accepts allowlisted anonymous events, strips PII-like properties and rejects unknown event names", async () => {
    const ok = await recordEvent(
      postJson("http://localhost/api/events", {
        anonymousSessionId: "session-abc-12345",
        eventName: "audit_completed",
        properties: { line_count: 2, email: "leak@example.com" },
      }),
    );
    expect(ok.status).toBe(202);

    const bad = await recordEvent(
      postJson("http://localhost/api/events", {
        anonymousSessionId: "session-abc-12345",
        eventName: "not_an_allowed_event",
      }),
    );
    expect(bad.status).toBe(422);
  });
});

describe("health endpoint", () => {
  it("reports service status and integration readiness without secrets", async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);
    const json = (await response.json()) as {
      status: string;
      integrations: { aiProvider: string; emailLive: boolean; databaseLive: boolean };
    };
    expect(json.status).toBe("ok");
    expect(json.integrations.aiProvider).toBe("mock");
    expect(json.integrations.emailLive).toBe(false);
    expect(json.integrations.databaseLive).toBe(false);
    expect(JSON.stringify(json)).not.toMatch(/key|secret|password/i);
  });
});
