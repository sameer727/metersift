import { z } from "zod";

import { getModelPricing } from "@/lib/pricing/catalog";

/**
 * Environment contract.
 *
 * Every integration credential is optional so the app builds and runs without
 * them. Feature flags derived from this object tell the rest of the app which
 * integrations are genuinely configured, so the UI can be honest about what is
 * mocked/local instead of pretending a production integration is live.
 *
 * This module is server-only: it reads `process.env` lazily at call time (never
 * at import time) so missing values cannot crash a production build.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.string().default("development"),
  AI_PROVIDER: z.enum(["mock", "anthropic", "openai", "google", "freepi"]).default("mock"),
  ANTHROPIC_API_KEY: z.string().trim().min(1).optional(),
  ANTHROPIC_MODEL: z.string().trim().min(1).optional(),
  OPENAI_API_KEY: z.string().trim().min(1).optional(),
  OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
  OPENAI_MODEL: z.string().trim().min(1).optional(),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).optional(),
  FREEPI_API_KEY: z.string().trim().min(1).optional(),
  FREEPI_BASE_URL: z.string().url().default("https://inference.freepi.ai/v1"),
  FREEPI_MODEL: z.string().trim().min(1).default("deepseek-v4.1-flash"),
  LLM_DAILY_SPEND_CAP_USD: z.coerce.number().positive().max(100).default(5),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().min(1).optional(),
  RESEND_API_KEY: z.string().trim().min(1).optional(),
  EMAIL_FROM: z.string().trim().min(1).optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_CONSULTATION_URL: z.string().trim().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function blankToUndefined(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length === 0 ? undefined : trimmed;
}

/** Reads and validates server env lazily. Missing optional values never throw. */
export function getServerEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const raw = {
    NODE_ENV: blankToUndefined(source.NODE_ENV) ?? "development",
    AI_PROVIDER: blankToUndefined(source.AI_PROVIDER) ?? "mock",
    ANTHROPIC_API_KEY: blankToUndefined(source.ANTHROPIC_API_KEY),
    ANTHROPIC_MODEL: blankToUndefined(source.ANTHROPIC_MODEL),
    OPENAI_API_KEY: blankToUndefined(source.OPENAI_API_KEY),
    OPENAI_BASE_URL: blankToUndefined(source.OPENAI_BASE_URL) ?? "https://api.openai.com/v1",
    OPENAI_MODEL: blankToUndefined(source.OPENAI_MODEL),
    GEMINI_API_KEY: blankToUndefined(source.GEMINI_API_KEY),
    GEMINI_MODEL: blankToUndefined(source.GEMINI_MODEL),
    FREEPI_API_KEY: blankToUndefined(source.FREEPI_API_KEY),
    FREEPI_BASE_URL: blankToUndefined(source.FREEPI_BASE_URL) ?? "https://inference.freepi.ai/v1",
    FREEPI_MODEL: blankToUndefined(source.FREEPI_MODEL) ?? "deepseek-v4.1-flash",
    LLM_DAILY_SPEND_CAP_USD: blankToUndefined(source.LLM_DAILY_SPEND_CAP_USD) ?? "5",
    SUPABASE_URL: blankToUndefined(source.SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: blankToUndefined(source.SUPABASE_SERVICE_ROLE_KEY),
    RESEND_API_KEY: blankToUndefined(source.RESEND_API_KEY),
    EMAIL_FROM: blankToUndefined(source.EMAIL_FROM),
    NEXT_PUBLIC_SITE_URL: blankToUndefined(source.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000",
    NEXT_PUBLIC_CONSULTATION_URL: blankToUndefined(source.NEXT_PUBLIC_CONSULTATION_URL),
  };
  return serverEnvSchema.parse(raw);
}

export interface IntegrationReadiness {
  aiProvider: "mock" | "anthropic" | "openai" | "google" | "freepi";
  aiLive: boolean;
  /** "live" = real provider configured, "demo" = explicit mock parser, "unavailable" = configured live provider is missing key/model or disallowed. */
  aiMode: "live" | "demo" | "unavailable";
  databaseLive: boolean;
  emailLive: boolean;
  consultationUrl: string | null;
}

/** Accepts only http(s) URLs so the consultation link can never be javascript:/data:. */
function safeHttpUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Derives which integrations are actually configured. Never exposes secrets. */
export function getIntegrationReadiness(env: ServerEnv = getServerEnv()): IntegrationReadiness {
  let aiLive = false;
  if (env.AI_PROVIDER === "anthropic" || env.AI_PROVIDER === "openai") {
    const aiKey = env.AI_PROVIDER === "anthropic" ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY;
    const configuredModel =
      env.AI_PROVIDER === "anthropic" ? env.ANTHROPIC_MODEL : env.OPENAI_MODEL;
    // Live intake is only claimed when the key exists AND the configured model is
    // in the verified pricing catalog (needed to reserve a provable spend bound).
    const catalogModel = configuredModel ? getModelPricing(configuredModel) : undefined;
    aiLive = Boolean(aiKey && catalogModel && catalogModel.provider === env.AI_PROVIDER);
  } else if (env.AI_PROVIDER === "google") {
    const catalogModel = env.GEMINI_MODEL ? getModelPricing(env.GEMINI_MODEL) : undefined;
    aiLive = Boolean(env.GEMINI_API_KEY && catalogModel && catalogModel.provider === "google");
  } else if (env.AI_PROVIDER === "freepi") {
    // Freepi is a development-only provider (ad-supported, consent required).
    // Production deployments must use Google, OpenAI, Anthropic or explicit mock.
    aiLive = env.NODE_ENV !== "production" && Boolean(env.FREEPI_API_KEY && env.FREEPI_MODEL);
  }
  const aiMode: IntegrationReadiness["aiMode"] = aiLive
    ? "live"
    : env.AI_PROVIDER === "mock"
      ? "demo"
      : "unavailable";
  return {
    aiProvider: aiLive ? env.AI_PROVIDER : "mock",
    aiLive,
    aiMode,
    databaseLive: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
    emailLive: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
    consultationUrl: safeHttpUrl(env.NEXT_PUBLIC_CONSULTATION_URL),
  };
}
