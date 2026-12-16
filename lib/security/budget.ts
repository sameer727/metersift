/**
 * Hard daily LLM spend cap.
 *
 * Two layers protect the LLM key:
 *  1. Provider-side hard spend limit ($5/day) configured in the Anthropic/OpenAI
 *     console — documented in README; this is the backstop outside our code.
 *  2. This app-side budget ledger. Before every LLM call we reserve a
 *     worst-case call cost against today's cap. If the reservation would exceed
 *     the cap, the call is refused and the UI falls back to the manual form.
 *
 * The reservation is a conservative upper bound for the allowed call shape
 * (≤2,000 input chars + prompt, ≤1,024 output tokens) on the most expensive
 * catalog model ($8 input / $40 output per 1M): ~2,500×$8/M + 1,024×$40/M ≈
 * $0.061, rounded to $0.06. With the default $5 cap that allows at most 83
 * calls per UTC day.
 */
export interface BudgetStore {
  getSpentMicroUsd(day: string): Promise<number>;
  /** Atomically reserve against a daily cap. Returns allowed=false without recording when over cap. */
  reserveSpentMicroUsd(
    day: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<{ allowed: boolean; spentMicroUsd: number }>;
  addSpentMicroUsd(day: string, amountMicroUsd: number): Promise<number>;
}

export const DEFAULT_DAILY_CAP_USD = 5;
export const DEFAULT_CALL_RESERVE_MICRO_USD = 60_000; // $0.06 per LLM call

export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export class MemoryBudgetStore implements BudgetStore {
  private readonly spent = new Map<string, number>();

  async getSpentMicroUsd(day: string): Promise<number> {
    return this.spent.get(day) ?? 0;
  }

  async reserveSpentMicroUsd(
    day: string,
    reserveMicroUsd: number,
    capMicroUsd: number,
  ): Promise<{ allowed: boolean; spentMicroUsd: number }> {
    const spent = this.spent.get(day) ?? 0;
    const reserve = Math.max(0, Math.round(reserveMicroUsd));
    if (spent + reserve > capMicroUsd) {
      return { allowed: false, spentMicroUsd: spent };
    }
    this.spent.set(day, spent + reserve);
    return { allowed: true, spentMicroUsd: spent + reserve };
  }

  async addSpentMicroUsd(day: string, amountMicroUsd: number): Promise<number> {
    const next = (this.spent.get(day) ?? 0) + Math.max(0, Math.round(amountMicroUsd));
    this.spent.set(day, next);
    return next;
  }
}

export interface BudgetReservation {
  allowed: boolean;
  capMicroUsd: number;
  reserveMicroUsd: number;
  spentMicroUsd: number;
  remainingMicroUsd: number;
}

export interface ReserveOptions {
  store: BudgetStore;
  day: string;
  capMicroUsd: number;
  reserveMicroUsd: number;
}

export async function reserveLlmBudget(options: ReserveOptions): Promise<BudgetReservation> {
  const { store, day, capMicroUsd, reserveMicroUsd } = options;
  const result = await store.reserveSpentMicroUsd(day, reserveMicroUsd, capMicroUsd);
  return {
    allowed: result.allowed,
    capMicroUsd,
    reserveMicroUsd,
    spentMicroUsd: result.spentMicroUsd,
    remainingMicroUsd: Math.max(0, capMicroUsd - result.spentMicroUsd),
  };
}

export function capUsdToMicroUsd(capUsd: number): number {
  const safe =
    Number.isFinite(capUsd) && capUsd > 0 ? Math.min(capUsd, 100) : DEFAULT_DAILY_CAP_USD;
  return Math.round(safe * 1_000_000);
}
