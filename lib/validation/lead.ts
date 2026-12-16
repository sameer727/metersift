import { z } from "zod";

export const SPEND_BANDS = [
  "under_100",
  "100_500",
  "500_2000",
  "2000_10000",
  "over_10000",
  "unknown",
] as const;

export const SPEND_BAND_LABELS: Record<(typeof SPEND_BANDS)[number], string> = {
  under_100: "Under $100 / month",
  "100_500": "$100 – $500 / month",
  "500_2000": "$500 – $2,000 / month",
  "2000_10000": "$2,000 – $10,000 / month",
  over_10000: "Over $10,000 / month",
  unknown: "Not sure",
};

export const leadSubmissionSchema = z.object({
  auditId: z.string().trim().min(16).max(128),
  email: z.string().trim().toLowerCase().email().max(254),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(80).optional(),
  spendBand: z.enum(SPEND_BANDS).optional(),
  marketingConsent: z.boolean().default(false),
  idempotencyKey: z.string().trim().min(8).max(120),
  /** Honeypot field. Real users never fill this; bots often do. */
  website: z.string().max(200).optional(),
});

export type LeadSubmission = z.infer<typeof leadSubmissionSchema>;

export const ANALYTICS_EVENTS = [
  "audit_started",
  "intake_used",
  "workload_added",
  "audit_completed",
  "report_viewed",
  "report_shared",
  "lead_submitted",
  "consultation_clicked",
  "price_alert_requested",
] as const;

export const analyticsEventSchema = z.object({
  anonymousSessionId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{8,64}$/),
  eventName: z.enum(ANALYTICS_EVENTS),
  properties: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});
