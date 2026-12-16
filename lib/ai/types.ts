import type { WorkloadInput } from "@/lib/audit-engine/types";
import type { ExtractedField } from "./prompts";

/** One line extracted from plain English, with the fields the LLM had to infer. */
export interface ExtractedWorkload extends WorkloadInput {
  inferred: ExtractedField[];
  inferredNotes?: Record<string, string>;
}

export interface IntakeExtraction {
  workloads: ExtractedWorkload[];
  notes: string[];
}

export type AiProviderName = "anthropic" | "openai" | "google" | "freepi" | "mock";

export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens: number;
  timeoutMs: number;
  /** Optional JSON Schema for providers with native structured output (Google). */
  responseSchema?: Record<string, unknown>;
  /** Optional caller abort signal (e.g. the HTTP request was cancelled). */
  signal?: AbortSignal;
}

export interface LlmCallResult {
  text: string;
  model: string;
  inputTokens: number;
  /** Billable output tokens; for Gemini this includes thinking tokens. */
  outputTokens: number;
  /** Thinking tokens included in outputTokens when the provider reports them. */
  thoughtTokens?: number;
  /** Cached input tokens when the provider reports them. */
  cachedInputTokens?: number;
}

/** Provider-agnostic LLM interface. The cost engine never calls a provider. */
export interface LlmProvider {
  readonly name: AiProviderName;
  complete(options: LlmCallOptions): Promise<LlmCallResult>;
}

export type IntakeFailureCode =
  | "ai_not_configured"
  | "timeout"
  | "provider_error"
  | "rate_limited"
  | "invalid_json"
  | "schema_invalid"
  | "content_blocked"
  | "unsupported_response"
  | "empty_result"
  | "budget_exhausted"
  | "budget_unavailable";

export interface IntakeFailure {
  ok: false;
  code: IntakeFailureCode;
  message: string;
  fallbackAvailable: true;
  provider: string;
}

export interface IntakeUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  thoughtTokens?: number;
  cachedInputTokens?: number;
}

export interface IntakeSuccess {
  ok: true;
  provider: string;
  promptVersion: string;
  data: IntakeExtraction;
  usedMockParser: boolean;
  latencyMs: number;
  usage?: IntakeUsage;
}

export type IntakeOutcome = IntakeSuccess | IntakeFailure;
