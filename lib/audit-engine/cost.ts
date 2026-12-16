import type { ModelPricing } from "@/lib/pricing/types";
import { tokenCostMicroUsd, roundHalfUpDiv, toBigInt } from "./money";

export interface LineCostParams {
  model: ModelPricing;
  requestsPerMonth: number;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  /** Share of input tokens that are a repeated prefix (basis points 0–10,000). */
  repeatedPrefixBp: number;
  /** Share of requests that can be batched (basis points 0–10,000). */
  batchableBp: number;
  applyCaching: boolean;
  applyBatch: boolean;
  /**
   * Charge the one-time cache-write cost for the cached prefix of a single
   * request. Internal callers that already accounted for it (routing slices)
   * pass false to avoid double charging.
   */
  includeCacheWrite?: boolean;
}

export interface LineCostBreakdown {
  standardMonthlyMicroUsd: number;
  afterCachingMonthlyMicroUsd: number;
  afterBatchMonthlyMicroUsd: number;
  cachingSavingsMicroUsd: number;
  batchSavingsMicroUsd: number;
  cachingApplied: boolean;
  batchApplied: boolean;
  cachingNote: string;
  batchNote: string;
  /** One-time monthly cache-write cost included when caching is applied. */
  cacheWriteCostMicroUsd: number;
}

interface PriceSet {
  input: bigint;
  output: bigint;
  cachedInput: bigint | null;
}

function standardPriceSet(model: ModelPricing): PriceSet {
  return {
    input: toBigInt(model.standard.inputMicroUsdPer1M),
    output: toBigInt(model.standard.outputMicroUsdPer1M),
    cachedInput:
      model.standard.cachedInputMicroUsdPer1M === null
        ? null
        : toBigInt(model.standard.cachedInputMicroUsdPer1M),
  };
}

/**
 * Batch prices for cached input tokens are derived by applying the provider's
 * batch discount ratio to the standard cache-read price. For every provider in
 * the catalog batch pricing is a flat 50% or 30%/40% of standard, so the ratio
 * is exact; it is rounded half-up to the nearest micro-USD per 1M otherwise.
 */
function batchPriceSet(model: ModelPricing): PriceSet | null {
  if (model.batch === null) return null;
  const stdIn = toBigInt(model.standard.inputMicroUsdPer1M);
  const stdCached = model.standard.cachedInputMicroUsdPer1M;
  const batchIn = toBigInt(model.batch.inputMicroUsdPer1M);
  let batchCached: bigint | null = null;
  if (stdCached !== null && stdIn > 0n) {
    batchCached = roundHalfUpDiv(toBigInt(stdCached) * batchIn, stdIn);
  }
  return {
    input: batchIn,
    output: toBigInt(model.batch.outputMicroUsdPer1M),
    cachedInput: batchCached,
  };
}

function sliceCost(
  requests: bigint,
  inputTokens: bigint,
  outputTokens: bigint,
  prices: PriceSet,
  cachingApplied: boolean,
  repeatedPrefixBp: bigint,
): bigint {
  const inputTokenCount = requests * inputTokens;
  const outputTokenCount = requests * outputTokens;
  if (cachingApplied && prices.cachedInput !== null && repeatedPrefixBp > 0n) {
    const cached = (inputTokenCount * repeatedPrefixBp) / 10_000n;
    const uncached = inputTokenCount - cached;
    return (
      tokenCostMicroUsd(uncached, prices.input) +
      tokenCostMicroUsd(cached, prices.cachedInput) +
      tokenCostMicroUsd(outputTokenCount, prices.output)
    );
  }
  return (
    tokenCostMicroUsd(inputTokenCount, prices.input) +
    tokenCostMicroUsd(outputTokenCount, prices.output)
  );
}

export function calculateLineCost(params: LineCostParams): LineCostBreakdown {
  const {
    model,
    requestsPerMonth,
    inputTokensPerRequest,
    outputTokensPerRequest,
    repeatedPrefixBp,
    batchableBp,
    applyCaching,
    applyBatch,
  } = params;
  const includeWrite = params.includeCacheWrite ?? true;

  const requests = toBigInt(requestsPerMonth);
  const inputTokens = toBigInt(inputTokensPerRequest);
  const outputTokens = toBigInt(outputTokensPerRequest);
  const prefixBp = BigInt(repeatedPrefixBp);
  const batchBp = BigInt(batchableBp);

  const std = standardPriceSet(model);
  const standardCost = sliceCost(requests, inputTokens, outputTokens, std, false, 0n);

  // ----- Lever 2: prompt caching (applied to the model's own published cache prices) -----
  const cacheRead = model.standard.cachedInputMicroUsdPer1M;
  const cacheWrite = model.standard.cacheWriteMicroUsdPer1M;
  let cachingApplied = false;
  let cachingNote = "No repeated prefix was given, so caching is not applied.";

  if (!applyCaching) {
    cachingNote = "Caching not evaluated for this scenario.";
  } else if (repeatedPrefixBp <= 0) {
    cachingNote = "No repeated prefix was given, so caching is not applied.";
  } else if (model.standard.cachedInputMicroUsdPer1M === null) {
    cachingNote = `${model.displayName} has no published prompt-cache price, so caching savings are not claimed.`;
  } else if (cacheRead !== null && cacheRead >= model.standard.inputMicroUsdPer1M) {
    cachingNote =
      "Cache-read price is not below the standard input price, so caching is not claimed.";
  } else if (requests === 0n) {
    cachingNote = "No requests, so caching is not applied.";
  } else {
    cachingApplied = true;
    cachingNote = `Cached ${(repeatedPrefixBp / 100).toFixed(0)}% of input tokens at the published cache-read price`;
    if (cacheWrite !== null) {
      cachingNote += `, plus one cache write per month for a single request's prefix at the cache-write price`;
    } else {
      cachingNote += "; the provider publishes no cache-write premium";
    }
    cachingNote += ".";
  }

  let writeCost = 0n;
  if (cachingApplied && cacheWrite !== null && includeWrite) {
    const cachedPrefixPerRequest = (inputTokens * prefixBp) / 10_000n;
    writeCost = tokenCostMicroUsd(cachedPrefixPerRequest, toBigInt(cacheWrite));
  }

  let afterCaching = cachingApplied
    ? sliceCost(requests, inputTokens, outputTokens, std, true, prefixBp) + writeCost
    : standardCost;

  // A lever must never make the bill more expensive. When the one-off cache-write
  // cost outweighs the cache-read saving (for example a single request per month),
  // caching is not claimed at all and the baseline stays at standard pricing.
  if (cachingApplied && afterCaching >= standardCost) {
    cachingApplied = false;
    afterCaching = standardCost;
    writeCost = 0n;
    cachingNote =
      "The one-off cache-write cost would outweigh the cache-read saving at this volume, so caching is not claimed.";
  }

  // ----- Lever 3: batch pricing (applied to the batchable share after caching) -----
  const batchPrices = batchPriceSet(model);
  const batchableRequests = (requests * batchBp) / 10_000n;
  let batchApplied = false;
  let batchNote = "No batchable share was given, so batch pricing is not applied.";

  if (!applyBatch) {
    batchNote = "Batch pricing not evaluated for this scenario.";
  } else if (batchableBp <= 0) {
    batchNote = "No batchable share was given, so batch pricing is not applied.";
  } else if (batchPrices === null) {
    batchNote = `No verified batch price is published for ${model.displayName}, so batch savings are not claimed.`;
  } else if (requests === 0n) {
    batchNote = "No requests, so batch pricing is not applied.";
  } else if (batchableRequests === 0n) {
    batchNote = "The batchable share rounds to zero requests, so batch pricing is not applied.";
  } else {
    batchApplied = true;
    batchNote = `Applied the published batch price to ${(batchableBp / 100).toFixed(0)}% of requests`;
  }

  let afterBatch = afterCaching;
  if (batchApplied && batchPrices !== null) {
    const standardRequests = requests - batchableRequests;
    const standardSlice = sliceCost(
      standardRequests,
      inputTokens,
      outputTokens,
      std,
      cachingApplied,
      prefixBp,
    );
    const batchSlice = sliceCost(
      batchableRequests,
      inputTokens,
      outputTokens,
      batchPrices,
      cachingApplied,
      prefixBp,
    );
    afterBatch = standardSlice + batchSlice + writeCost;
    if (afterBatch >= afterCaching) {
      batchApplied = false;
      afterBatch = afterCaching;
      batchNote = "Batch pricing did not reduce cost for this workload, so it is not claimed.";
    }
  }

  return {
    standardMonthlyMicroUsd: Number(standardCost),
    afterCachingMonthlyMicroUsd: Number(afterCaching),
    afterBatchMonthlyMicroUsd: Number(afterBatch),
    cachingSavingsMicroUsd: Number(standardCost - afterCaching),
    batchSavingsMicroUsd: Number(afterCaching - afterBatch),
    cachingApplied,
    batchApplied,
    cachingNote,
    batchNote,
    cacheWriteCostMicroUsd: Number(writeCost),
  };
}
