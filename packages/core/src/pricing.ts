export type CostRates = {
  costIn: number;
  costCache: number;
  costOut: number;
};

export type Usage = {
  promptTokens: number;
  completionTokens: number;
  cachedTokens?: number;
};

export type CostBreakdown = {
  cost: number;
  freshInTokens: number;
  cachedTokens: number;
  outTokens: number;
};

export function computeCost(usage: Usage, rates: CostRates): CostBreakdown {
  const cachedTokens = Math.max(0, Math.min(usage.cachedTokens ?? 0, usage.promptTokens));
  const freshInTokens = Math.max(0, usage.promptTokens - cachedTokens);
  const outTokens = Math.max(0, usage.completionTokens);

  const cost =
    (freshInTokens * rates.costIn +
      cachedTokens * rates.costCache +
      outTokens * rates.costOut) /
    1_000_000;

  return { cost, freshInTokens, cachedTokens, outTokens };
}