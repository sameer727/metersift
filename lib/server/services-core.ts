import { createHash, randomBytes, randomUUID } from "node:crypto";

import {
  createAnthropicProvider,
  createMockProvider,
  createOpenAiProvider,
} from "@/lib/ai/providers";
import type { LlmProvider } from "@/lib/ai/types";
import { getIntegrationReadiness, getServerEnv } from "@/lib/config/env";
import { LocalStore } from "@/lib/database/local-store";
import { SupabaseStore } from "@/lib/database/supabase-store";
import type { AuditStore } from "@/lib/database/types";
import {
  createResendEmailSender,
  createUnconfiguredEmailSender,
  type EmailSender,
} from "@/lib/email/sender";
import { DEFAULT_CALL_RESERVE_MICRO_USD, capUsdToMicroUsd } from "@/lib/security/budget";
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
    if (!env.ANTHROPIC_API_KEY || !env.ANTHROPIC_MODEL) {
      return { provider: null, label: "anthropic" };
    }
    return {
      provider: createAnthropicProvider(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL),
      label: "anthropic",
    };
  }
  if (env.AI_PROVIDER === "openai") {
    if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) {
      return { provider: null, label: "openai" };
    }
    return {
      provider: createOpenAiProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL, env.OPENAI_BASE_URL),
      label: "openai",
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

export function getBudgetConfig(): { dailyCapMicroUsd: number; callReserveMicroUsd: number } {
  const env = getServerEnv();
  return {
    dailyCapMicroUsd: capUsdToMicroUsd(env.LLM_DAILY_SPEND_CAP_USD),
    callReserveMicroUsd: DEFAULT_CALL_RESERVE_MICRO_USD,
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
