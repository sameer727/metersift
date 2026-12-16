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

export interface LlmCallOptions {
  systemPrompt: string;
  userPrompt: string;
  maxOutputTokens: number;
  timeoutMs: number;
}

export interface LlmCallResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Provider-agnostic LLM interface. The cost engine never calls a provider. */
export interface LlmProvider {
  readonly name: "anthropic" | "openai" | "mock";
  complete(options: LlmCallOptions): Promise<LlmCallResult>;
}

export type IntakeFailureCode =
  | "ai_not_configured"
  | "timeout"
  | "provider_error"
  | "rate_limited"
  | "invalid_json"
  | "schema_invalid"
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

export interface IntakeSuccess {
  ok: true;
  provider: string;
  promptVersion: string;
  data: IntakeExtraction;
  usedMockParser: boolean;
  latencyMs: number;
}

export type IntakeOutcome = IntakeSuccess | IntakeFailure;
