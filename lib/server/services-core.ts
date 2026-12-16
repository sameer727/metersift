import { createHash, randomBytes, randomUUID } from "node:crypto";

import { resolveIntakeModelLimits, type IntakeModelLimits } from "@/lib/ai/limits";
import {
  createAnthropicProvider,
  createFreepiProvider,
  createGoogleProvider,
  createMockProvider,
  createOpenAiProvider,
} from "@/lib/ai/providers";
import type { LlmProvider } from "@/lib/ai/types";
import { getModelPricing } from "@/lib/pricing/catalog";
import { getIntegrationReadiness, getServerEnv } from "@/lib/config/env";
import { LocalStore } from "@/lib/database/local-store";
import { SupabaseStore } from "@/lib/database/supabase-store";
import type { AuditStore } from "@/lib/database/types";
import {
  createResendEmailSender,
  createUnconfiguredEmailSender,
  type EmailSender,
} from "@/lib/email/sender";
import { capUsdToMicroUsd } from "@/lib/security/budget";
import { defaultRateLimiter } from "@/lib/security/rate-limit";

let cachedStore: AuditStore | null = null;
let cachedEmailSender: EmailSender | null = null;

/** Test helper: drops cached singletons and the in-memory rate limiter. */
export function resetServicesForTests(): void {
  cachedStore = null;
  cachedEmailSender = null;
  defaultRateLimiter.reset();
}

export function getStore(): AuditStore {
  if (cachedStore) return cachedStore;
  const env = getServerEnv();
  const readiness = getIntegrationReadiness(env);
  if (readiness.databaseLive && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    cachedStore = new SupabaseStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  } else {
    const filePath = process.env.LOCAL_STORE_PATH?.trim() || ".data/metersift-store.json";
    cachedStore = new LocalStore(filePath);
  }
  return cachedStore;
}

export function getLlmProvider(): { provider: LlmProvider | null; label: string } {
  const env = getServerEnv();
  if (env.AI_PROVIDER === "anthropic") {
    const model = env.ANTHROPIC_MODEL ? getModelPricing(env.ANTHROPIC_MODEL) : undefined;
    if (!env.ANTHROPIC_API_KEY || !model || model.provider !== "anthropic") {
      return { provider: null, label: "anthropic" };
    }
    return {
      provider: createAnthropicProvider(env.ANTHROPIC_API_KEY, model.modelId),
      label: "anthropic",
    };
  }
  if (env.AI_PROVIDER === "openai") {
    const model = env.OPENAI_MODEL ? getModelPricing(env.OPENAI_MODEL) : undefined;
    if (!env.OPENAI_API_KEY || !model || model.provider !== "openai") {
      return { provider: null, label: "openai" };
    }
    return {
      provider: createOpenAiProvider(env.OPENAI_API_KEY, model.modelId, env.OPENAI_BASE_URL),
      label: "openai",
    };
  }
  if (env.AI_PROVIDER === "google") {
    const model = env.GEMINI_MODEL ? getModelPricing(env.GEMINI_MODEL) : undefined;
    if (!env.GEMINI_API_KEY || !model || model.provider !== "google") {
      return { provider: null, label: "google" };
    }
    return {
      provider: createGoogleProvider(env.GEMINI_API_KEY, model.modelId),
      label: "google",
    };
  }
  if (env.AI_PROVIDER === "freepi") {
    // Development-only provider: refuse in production instead of silently
    // falling back to the mock parser.
    if (env.NODE_ENV === "production") {
      return { provider: null, label: "freepi" };
    }
    if (!env.FREEPI_API_KEY || !env.FREEPI_MODEL) {
      return { provider: null, label: "freepi" };
    }
    return {
      provider: createFreepiProvider(env.FREEPI_API_KEY, env.FREEPI_MODEL, env.FREEPI_BASE_URL),
      label: "freepi",
    };
  }
  return { provider: createMockProvider(), label: "mock" };
}

export function getEmailSender(): EmailSender {
  if (cachedEmailSender) return cachedEmailSender;
  const env = getServerEnv();
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    cachedEmailSender = createResendEmailSender(env.RESEND_API_KEY, env.EMAIL_FROM);
  } else {
    cachedEmailSender = createUnconfiguredEmailSender();
  }
  return cachedEmailSender;
}

export interface BudgetConfig {
  dailyCapMicroUsd: number;
  /** Verified prices for the configured intake model (worst case when the model is unknown). */
  modelLimits: IntakeModelLimits;
  /** True only when the daily ledger lives in the shared Supabase database. */
  distributedBudgetAvailable: boolean;
}

export function getBudgetConfig(): BudgetConfig {
  const env = getServerEnv();
  const readiness = getIntegrationReadiness(env);
  const modelId =
    env.AI_PROVIDER === "anthropic"
      ? env.ANTHROPIC_MODEL
      : env.AI_PROVIDER === "openai"
        ? env.OPENAI_MODEL
        : env.AI_PROVIDER === "google"
          ? env.GEMINI_MODEL
          : env.AI_PROVIDER === "freepi"
            ? env.FREEPI_MODEL
            : null;
  return {
    dailyCapMicroUsd: capUsdToMicroUsd(env.LLM_DAILY_SPEND_CAP_USD),
    modelLimits: resolveIntakeModelLimits(env.AI_PROVIDER, modelId),
    distributedBudgetAvailable: readiness.databaseLive,
  };
}

export function getSiteUrl(): string {
  const env = getServerEnv();
  return env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
}

export function getConsultationUrl(): string | null {
  return getIntegrationReadiness().consultationUrl;
}

export function newInternalId(): string {
  return randomUUID();
}

/** High-entropy capability id for private audit access (256 bits, base64url). */
export function newAuditAccessId(): string {
  return randomBytes(32).toString("base64url");
}

/** Short, unguessable public share id (12 bytes = 96 bits, base64url ≈ 16 chars). */
export function newPublicShareId(): string {
  return randomBytes(12).toString("base64url");
}

export function hashAccessId(accessId: string): string {
  return createHash("sha256").update(accessId).digest("hex");
}
