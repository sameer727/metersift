import { describe, expect, it } from "vitest";

import { formatSavingsPercent, savingsPercentValue } from "@/lib/format/percent";

const USD = 1_000_000; // micro-USD per dollar

describe("savings percentage formatting", () => {
  it("never prints 100% while a positive optimised cost remains", () => {
    // The live defect: $17,915 saved of $18,000 is 99.53%, which used to render
    // as "100% lower" beside an optimised cost of $85.
    expect(formatSavingsPercent(17_915 * USD, 18_000 * USD)).toBe("99.5");
    expect(formatSavingsPercent(9_999_999, 10_000_000)).toBe("99.9");
  });

  it("truncates rather than rounding up, at every boundary", () => {
    expect(formatSavingsPercent(995_000, 1_000_000)).toBe("99.5"); // exactly 99.5
    expect(formatSavingsPercent(995_100, 1_000_000)).toBe("99.5"); // 99.51 → 99.5
    expect(formatSavingsPercent(999_900, 1_000_000)).toBe("99.9"); // 99.99 → 99.9
    expect(formatSavingsPercent(999_999, 1_000_000)).toBe("99.9"); // 99.9999 → 99.9
    expect(formatSavingsPercent(5_000_000, 10_000_000)).toBe("50.0");
    expect(formatSavingsPercent(1, 10_000_000)).toBe("0.0");
  });

  it("prints 100 only when the optimised cost is genuinely zero", () => {
    expect(formatSavingsPercent(18_000 * USD, 18_000 * USD)).toBe("100");
  });

  it("reports zero savings as zero without a sign or a dash", () => {
    expect(formatSavingsPercent(0, 18_000 * USD)).toBe("0.0");
    expect(savingsPercentValue(0, 18_000 * USD)).toBe(0);
  });

  it("makes no percentage claim when there is no current spend", () => {
    expect(formatSavingsPercent(0, 0)).toBeNull();
    expect(formatSavingsPercent(1_000, 0)).toBeNull();
  });

  it("clamps impossible inputs instead of printing a nonsense claim", () => {
    // A saving larger than the bill cannot be rendered as >100%.
    expect(formatSavingsPercent(20_000 * USD, 18_000 * USD)).toBe("100");
    // Negative savings are not a percentage claim either.
    expect(formatSavingsPercent(-5_000, 18_000 * USD)).toBe("0.0");
    expect(formatSavingsPercent(Number.NaN, 18_000 * USD)).toBeNull();
    expect(formatSavingsPercent(1_000, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
