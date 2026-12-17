import { RateLimiter } from "@/lib/security/rate-limit";
import {
  MemoryBudgetStore,
  capUsdToMicroUsd,
  reserveLlmBudget,
  todayUtc,
} from "@/lib/security/budget";
import { describe, expect, it } from "vitest";

import { RATE_LIMITS } from "@/lib/security/rate-limit";

describe("rate limiter", () => {
  it("allows requests up to the limit and blocks the next one", () => {
    const now = 1_000_000;
    const limiter = new RateLimiter(() => now);
    for (let i = 0; i < 3; i += 1) {
      expect(limiter.check("ip:1", 3, 60_000).allowed).toBe(true);
    }
    const blocked = limiter.check("ip:1", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.resetAtMs).toBe(now + 60_000);
  });

  it("tracks separate keys independently", () => {
    const limiter = new RateLimiter(() => 1_000);
    expect(limiter.check("ip:1", 1, 60_000).allowed).toBe(true);
    expect(limiter.check("ip:1", 1, 60_000).allowed).toBe(false);
    expect(limiter.check("ip:2", 1, 60_000).allowed).toBe(true);
  });

  it("resets after the window elapses", () => {
    let now = 0;
    const limiter = new RateLimiter(() => now);
    expect(limiter.check("k", 1, 1_000).allowed).toBe(true);
    now = 1_001;
    expect(limiter.check("k", 1, 1_000).allowed).toBe(true);
  });

  it("prunes idle keys so one-off IPs do not grow memory without bound", () => {
    let now = 0;
    const limiter = new RateLimiter(() => now);
    for (let i = 0; i < 3_000; i += 1) {
      limiter.check(`ip:${i}`, 5, 60_000);
    }
    expect(limiter.trackedKeys).toBeLessThanOrEqual(2_048);
    // A fresh request from a new IP after the sweep still works.
    now = 20 * 60 * 1000;
    expect(limiter.check("ip:fresh", 5, 60_000).allowed).toBe(true);
    expect(limiter.trackedKeys).toBeLessThanOrEqual(2_048);
  });
});

describe("hard daily LLM spend cap", () => {
  it("caps a $5/day budget at 83 reservations of the $0.06 worst-case call cost", async () => {
    const store = new MemoryBudgetStore();
    const cap = capUsdToMicroUsd(5);
    const reserve = 60_000; // example fixed reservation used to test the ledger math
    expect(cap).toBe(5_000_000);
    let allowed = 0;
    for (let i = 0; i < 200; i += 1) {
      const result = await reserveLlmBudget({
        store,
        day: "2026-12-16",
        capMicroUsd: cap,
        reserveMicroUsd: reserve,
      });
      if (result.allowed) allowed += 1;
    }
    expect(allowed).toBe(83); // floor(5,000,000 / 60,000)
    expect(await store.getSpentMicroUsd("2026-12-16")).toBe(83 * 60_000);
  });

  it("resets budget on a new UTC day", async () => {
    const store = new MemoryBudgetStore();
    await store.addSpentMicroUsd("2026-12-16", 5_000_000);
    const blocked = await reserveLlmBudget({
      store,
      day: "2026-12-16",
      capMicroUsd: 5_000_000,
      reserveMicroUsd: 60_000,
    });
    expect(blocked.allowed).toBe(false);
    const nextDay = await reserveLlmBudget({
      store,
      day: "2026-12-17",
      capMicroUsd: 5_000_000,
      reserveMicroUsd: 60_000,
    });
    expect(nextDay.allowed).toBe(true);
  });

  it("reports remaining budget and refuses without recording spend when over cap", async () => {
    const store = new MemoryBudgetStore();
    await store.addSpentMicroUsd("2026-12-16", 4_950_000);
    const result = await reserveLlmBudget({
      store,
      day: "2026-12-16",
      capMicroUsd: 5_000_000,
      reserveMicroUsd: 60_000,
    });
    expect(result.allowed).toBe(false);
    expect(result.remainingMicroUsd).toBe(50_000);
    expect(await store.getSpentMicroUsd("2026-12-16")).toBe(4_950_000);
  });

  it("formats the UTC day and clamps invalid cap values", () => {
    expect(todayUtc(new Date("2026-12-16T23:59:59-05:00"))).toBe("2026-12-17");
    expect(capUsdToMicroUsd(-1)).toBe(5_000_000);
    expect(capUsdToMicroUsd(500)).toBe(100_000_000); // clamped to the 100 USD ceiling
  });
});

describe("endpoint buckets", () => {
  it("configures the feedback bucket at the same abuse level as leads", () => {
    expect(RATE_LIMITS.feedback).toEqual({ limit: 5, windowMs: 10 * 60 * 1000 });
    expect(RATE_LIMITS.leads).toEqual({ limit: 5, windowMs: 10 * 60 * 1000 });
    expect(RATE_LIMITS.intake.limit).toBeLessThanOrEqual(10);
  });
});
