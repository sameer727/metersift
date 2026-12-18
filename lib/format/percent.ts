/**
 * Savings-percentage formatting.
 *
 * A percentage is a *claim*, so it must never be rounded up into a stronger
 * claim than the money supports. Rounding 99.53% with `Math.round` produced
 * "100% lower" next to an optimised cost of $85 — a number the arithmetic
 * contradicts. Everything here truncates toward zero and refuses to print 100%
 * unless the optimised cost is genuinely zero.
 */

/** Share of the current spend that is saved, as a 0–100 number truncated to 0.1. */
export function savingsPercentValue(savedMicroUsd: number, currentMicroUsd: number): number | null {
  if (!Number.isFinite(savedMicroUsd) || !Number.isFinite(currentMicroUsd)) return null;
  if (currentMicroUsd <= 0) return null; // nothing to be a percentage of
  const ratio = Math.min(1, Math.max(0, savedMicroUsd / currentMicroUsd));
  // Truncate (never round up) to one decimal place.
  return Math.floor(ratio * 1000) / 10;
}

/**
 * Display string for a savings percentage, or null when the workload has no
 * current spend (in which case callers should not make a percentage claim).
 *
 * 99.53% → "99.5"   99.99% → "99.9"   100% (optimised $0) → "100"   0 → "0.0"
 */
export function formatSavingsPercent(
  savedMicroUsd: number,
  currentMicroUsd: number,
): string | null {
  const value = savingsPercentValue(savedMicroUsd, currentMicroUsd);
  if (value === null) return null;
  if (value >= 100) return "100";
  return value.toFixed(1);
}

/**
 * Same rule for values already expressed in whole dollars (the sanitized public
 * report stores dollars, not micro-USD).
 */
export function formatSavingsPercentFromDollars(
  savedUsd: number,
  currentUsd: number,
): string | null {
  return formatSavingsPercent(savedUsd, currentUsd);
}
