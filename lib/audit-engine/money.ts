/**
 * Money helpers.
 *
 * All amounts are integer micro-USD (1 USD = 1,000,000 micro-USD). Token prices
 * are integer micro-USD per 1,000,000 tokens, so token costs are computed with
 * BigInt and rounded half-up once per component. No floating point enters the
 * cost calculation.
 */
export const MICRO_USD_PER_USD = 1_000_000;
export const MICRO_USD_PER_CENT = 10_000;
const ONE_MILLION = 1_000_000n;

/** Round a non-negative rational (numerator / denominator) half-up to an integer. */
export function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new Error("denominator must be positive");
  if (numerator < 0n) throw new Error("numerator must be non-negative");
  return (numerator * 2n + denominator) / (denominator * 2n);
}

/** Cost in micro-USD for `tokens` at `pricePer1M` micro-USD per 1M tokens. */
export function tokenCostMicroUsd(tokens: bigint, pricePer1M: bigint): bigint {
  if (tokens < 0n || pricePer1M < 0n) throw new Error("tokens and price must be non-negative");
  return roundHalfUpDiv(tokens * pricePer1M, ONE_MILLION);
}

/** Apply a basis-point fraction to an amount, rounded half-up. */
export function applyBasisPoints(amount: bigint, bp: bigint): bigint {
  return roundHalfUpDiv(amount * bp, 10_000n);
}

export function toBigInt(value: number): bigint {
  if (!Number.isFinite(value)) throw new Error("non-finite value");
  return BigInt(Math.round(value));
}

/** Format integer micro-USD as USD with cents (half-up). */
export function formatUsdFromMicroUsd(microUsd: number): string {
  const negative = microUsd < 0;
  const abs = BigInt(Math.abs(Math.round(microUsd)));
  const cents = roundHalfUpDiv(abs, 10_000n);
  const dollars = cents / 100n;
  const remainder = (cents % 100n).toString().padStart(2, "0");
  const groups = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}$${groups}.${remainder}`;
}

/** Convert micro-USD to integer cents (half-up). */
export function microUsdToCents(microUsd: number): number {
  return Number(roundHalfUpDiv(toBigInt(microUsd), 10_000n));
}
