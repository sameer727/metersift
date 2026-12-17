import { describe, expect, it } from "vitest";

import { feedbackSchema } from "@/lib/validation/feedback";

const valid = {
  role: "saas_developer",
  payerStatus: "company_pays",
  providers: ["openai", "google"],
  spendBand: "100_500",
  challenge: "Nobody knows what a new feature will cost before we ship it.",
  techniques: ["prompt_caching"],
  trustFeedback: "The caching math looked right; the routing split felt optimistic.",
  usefulnessScore: 4,
  missing: "Usage CSV import",
  reuseIntent: "yes",
  quoteConsent: true,
  email: "",
};

describe("feedback questionnaire validation", () => {
  it("accepts a complete minimal response without optional fields", () => {
    const result = feedbackSchema.safeParse({
      ...valid,
      providers: [],
      techniques: [],
      missing: undefined,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown role and an out-of-range score", () => {
    expect(feedbackSchema.safeParse({ ...valid, role: "astronaut" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, usefulnessScore: 6 }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, usefulnessScore: 0 }).success).toBe(false);
  });

  it("rejects unknown providers, techniques and spend bands (strict enums)", () => {
    expect(feedbackSchema.safeParse({ ...valid, providers: ["openai", "made-up"] }).success).toBe(
      false,
    );
    expect(feedbackSchema.safeParse({ ...valid, techniques: ["time_travel"] }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, spendBand: "one_million" }).success).toBe(false);
  });

  it("requires the open-text answers and caps their length", () => {
    expect(feedbackSchema.safeParse({ ...valid, challenge: "" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, trustFeedback: "  " }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, challenge: "x".repeat(2001) }).success).toBe(false);
  });

  it("accepts blank or valid optional email and rejects an invalid one", () => {
    expect(feedbackSchema.safeParse({ ...valid, email: "" }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...valid, email: "dev@example.com" }).success).toBe(true);
    expect(feedbackSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(feedbackSchema.safeParse({ ...valid, email: "x".repeat(201) }).success).toBe(false);
  });

  it("rejects a filled honeypot so bots are silently ignored downstream", () => {
    expect(feedbackSchema.safeParse({ ...valid, website: "http://spam.example" }).success).toBe(
      false,
    );
  });
});
