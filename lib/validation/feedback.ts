import { z } from "zod";

/**
 * Feedback questionnaire (research channel; see docs/CUSTOMER_RESEARCH_SHORTLIST.md).
 * Minimal PII by design: an optional contact email; no names, companies or usage exports.
 */
export const FEEDBACK_ROLES = [
  "ai_startup_founder",
  "indie_ai_developer",
  "saas_developer",
  "ai_automation_engineer",
  "engineering_manager",
  "oss_ai_maintainer",
  "other",
] as const;

export const FEEDBACK_PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
  "other_self_hosted",
] as const;

export const FEEDBACK_TECHNIQUES = [
  "prompt_caching",
  "batch_pricing",
  "routing",
  "committed_discounts",
  "none",
] as const;

export const FEEDBACK_SPEND_BANDS = [
  "under_100",
  "100_500",
  "500_2000",
  "2000_10000",
  "over_10000",
  "unknown",
] as const;

export const feedbackSchema = z.object({
  role: z.enum(FEEDBACK_ROLES),
  payerStatus: z.enum(["pays_self", "company_pays", "no"]),
  providers: z.array(z.enum(FEEDBACK_PROVIDERS)).max(FEEDBACK_PROVIDERS.length).default([]),
  spendBand: z.enum(FEEDBACK_SPEND_BANDS),
  challenge: z.string().trim().min(1).max(2_000),
  techniques: z.array(z.enum(FEEDBACK_TECHNIQUES)).max(FEEDBACK_TECHNIQUES.length).default([]),
  trustFeedback: z.string().trim().min(1).max(2_000),
  usefulnessScore: z.number().int().min(1).max(5),
  missing: z.string().trim().max(2_000).optional().or(z.literal("")),
  reuseIntent: z.enum(["yes", "maybe", "no"]),
  quoteConsent: z.boolean(),
  email: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
      message: "Optional email must be a valid email address.",
    })
    .optional()
    .or(z.literal("")),
  /** Honeypot: bots fill this; humans never see it. Must be empty. */
  website: z.string().max(0).optional(),
});

export type FeedbackInput = z.infer<typeof feedbackSchema>;
