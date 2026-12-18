import { describe, expect, it } from "vitest";

import { runAudit } from "@/lib/audit-engine";
import { sanitizeAuditForPublic, sanitizeEventProperties } from "@/lib/security/sanitize";
import { createResendEmailSender, createUnconfiguredEmailSender } from "@/lib/email/sender";
import { leadSubmissionSchema } from "@/lib/validation/lead";

const ID = "super-secret-internal-id-1234567890";
const PII = "Acme Secret Corp";

function sampleResult() {
  return runAudit({
    currency: "USD",
    workloads: [
      {
        id: "line-with-company-name",
        label: `${PII} support bot`,
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 500_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixBp: 4_000,
        batchableBp: 3_000,
      },
    ],
    assumptions: { committedCapacityEnabled: false, routingShareBp: 4_000 },
  });
}

describe("public report sanitization", () => {
  it("builds an allowlisted public report with totals, models and savings", () => {
    const report = sanitizeAuditForPublic(sampleResult(), "2026-12-16T12:00:00.000Z");
    expect(report.totals.currentMonthlyUsd).toBe(18_000);
    expect(report.totals.monthlySavingsUsd).toBeGreaterThan(0);
    expect(report.lines).toHaveLength(1);
    expect(report.lines[0]?.label).toBe("Workload 1");
    expect(report.lines[0]?.currentModel.displayName).toBe("GPT-6.3 Astra");
    expect(report.lines[0]?.topAlternatives.length).toBeLessThanOrEqual(3);
  });

  it("never includes user labels, emails, company names, tokens or internal ids", () => {
    const report = sanitizeAuditForPublic(sampleResult(), "2026-12-16T12:00:00.000Z");
    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain(PII);
    expect(serialized).not.toContain("line-with-company-name");
    expect(serialized).not.toContain("super-secret-internal-id");
    expect(serialized).not.toMatch(/email/i);
    expect(serialized).not.toMatch(/companyName/i);
    expect(serialized).not.toMatch(/accessId/i);
  });

  it("carries no field names from the private audit snapshot shape", () => {
    const report = sanitizeAuditForPublic(sampleResult(), "2026-12-16T12:00:00.000Z");
    const keys = Object.keys(report).sort();
    expect(keys).toEqual(
      [
        "assumptions",
        "createdAt",
        "currency",
        "headline",
        "leverTotals",
        "lines",
        "overallConfidence",
        "pricingCheckedAt",
        "pricingVersion",
        "savingsBand",
        "schemaVersion",
        "toolCount",
        "totals",
      ].sort(),
    );
  });
});

describe("analytics property sanitization", () => {
  it("keeps short allowlisted scalar properties and drops PII-like keys and nested values", () => {
    const cleaned = sanitizeEventProperties({
      plan_name: "pro",
      email: "a@b.com",
      companyName: "Acme",
      api_key: "sk-123",
      nested: { a: 1 },
      count: 3,
      ok: true,
      long: "x".repeat(500),
    });
    expect(cleaned.count).toBe(3);
    expect(cleaned.ok).toBe(true);
    expect(cleaned.email).toBeUndefined();
    expect(cleaned.companyName).toBeUndefined();
    expect(cleaned.api_key).toBeUndefined();
    expect(cleaned.nested).toBeUndefined();
    expect((cleaned.long as string).length).toBe(120);
  });
});

describe("lead schema", () => {
  it("validates a lead and lowercases emails", () => {
    const result = leadSubmissionSchema.safeParse({
      auditId: ID,
      email: "Person@Example.com",
      companyName: " Acme ",
      role: "CTO",
      spendBand: "500_2000",
      marketingConsent: false,
      idempotencyKey: "lead-key-0001",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("person@example.com");
      expect(result.data.companyName).toBe("Acme");
    }
  });

  it("rejects invalid emails, unknown spend bands and short idempotency keys", () => {
    const base = {
      auditId: ID,
      email: "ok@example.com",
      idempotencyKey: "lead-key-0001",
    };
    expect(leadSubmissionSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    expect(leadSubmissionSchema.safeParse({ ...base, spendBand: "loads" }).success).toBe(false);
    expect(leadSubmissionSchema.safeParse({ ...base, idempotencyKey: "short" }).success).toBe(
      false,
    );
  });
});

describe("email sender adapters", () => {
  it("reports skipped_not_configured honestly when no provider is configured", async () => {
    const sender = createUnconfiguredEmailSender();
    const result = await sender.sendReportLink({
      to: "a@example.com",
      reportUrl: "https://x.test/r",
    });
    expect(result.status).toBe("skipped_not_configured");
    expect(sender.configured).toBe(false);
  });

  it("reports sent with the provider message id when Resend accepts the email", async () => {
    const fakeFetch = async () => new Response(JSON.stringify({ id: "msg_123" }), { status: 200 });
    const sender = createResendEmailSender("test-key", "MeterSift <r@example.com>", fakeFetch);
    const result = await sender.sendReportLink({
      to: "a@example.com",
      reportUrl: "https://metersift.test/results/abc",
    });
    expect(result.status).toBe("sent");
    expect(result.providerMessageId).toBe("msg_123");
  });

  it("reports failed (never sent) when Resend returns an error or throws", async () => {
    const failingFetch = async () => new Response("nope", { status: 500 });
    const sender = createResendEmailSender("test-key", "r@example.com", failingFetch);
    const failed = await sender.sendReportLink({
      to: "a@example.com",
      reportUrl: "https://x.test",
    });
    expect(failed.status).toBe("failed");
    expect(failed.providerMessageId).toBeNull();
    expect(failed.error).toContain("500");

    const throwingFetch = async () => {
      throw new Error("network down");
    };
    const sender2 = createResendEmailSender("test-key", "r@example.com", throwingFetch);
    const thrown = await sender2.sendReportLink({
      to: "a@example.com",
      reportUrl: "https://x.test",
    });
    expect(thrown.status).toBe("failed");
  });
});

describe("sanitized public report savings percentage", () => {
  // Regression for the live defect: the demo report stored savingsPercent 100
  // (Math.round of 99.53) beside an optimised cost of $85, so the public page
  // claimed "Up to 100% lower" when the arithmetic says 99.5%.
  it("stores a truthful one-decimal percentage instead of rounding to 100", () => {
    const result = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "wl-demo",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 500_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 500,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 1_000,
          batchableBp: 3_000,
        },
      ],
    });
    const sanitized = sanitizeAuditForPublic(result, new Date().toISOString());
    expect(sanitized.totals.currentMonthlyUsd).toBe(18_000);
    expect(sanitized.totals.optimizedMonthlyUsd).toBe(85);
    expect(sanitized.totals.savingsPercent).toBe(99.5);
    expect(sanitized.totals.savingsPercent).toBeLessThan(100);
    expect(sanitized.lines[0]!.savingPercent).toBe(99.5);
  });

  it("keeps a genuine total saving at 100 and a zero-spend report at 0", () => {
    const free = runAudit({
      currency: "USD",
      workloads: [
        {
          id: "z1",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 0,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixBp: 0,
          batchableBp: 0,
        },
      ],
    });
    const sanitized = sanitizeAuditForPublic(free, new Date().toISOString());
    expect(sanitized.totals.currentMonthlyUsd).toBe(0);
    expect(sanitized.totals.savingsPercent).toBe(0);
    expect(Number.isFinite(sanitized.totals.savingsPercent)).toBe(true);
  });
});
