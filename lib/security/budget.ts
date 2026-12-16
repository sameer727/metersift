/**
 * Hard daily LLM spend cap.
 *
 * Two layers protect the LLM key:
 *  1. Provider-side spend controls configured in the provider console — see
 *     docs/PRODUCTION_SETUP.md for what each vendor actually offers.
 *  2. This app-side budget ledger. Before every LLM call we reserve a strict
 *     upper bound for THAT call, computed in lib/ai/limits.ts from the actual
 *     prompt bytes (tokens ≤ UTF-8 bytes) and the configured model's verified
 *     catalog price, plus the max output tokens. If the reservation would
 *     exceed today's cap, the call is refused and the UI falls back to the
 *     manual form. Failed calls keep their reservation charged.
 *
 * With the default $5 cap the number of calls per UTC day is
 * floor($5 / reserve-per-call): about 5,500 calls/day on the cheapest catalog
 * model (Haiku 5.5) with a short description, about 3,800/day on Haiku 5.5 with
 * a maximum-size description, and about 48/day on the most expensive (Fable 5.2 with
 * a maximum-length prompt).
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
