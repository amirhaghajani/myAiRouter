import { describe, expect, it } from "vitest";
import { computeCost } from "../src/pricing";

const rates = { costIn: 1, costCache: 0.5, costOut: 2 };

describe("computeCost", () => {
  it("bills fresh input, cached input and output separately", () => {
    const result = computeCost(
      { promptTokens: 1000, completionTokens: 500, cachedTokens: 400 },
      rates,
    );
    expect(result.freshInTokens).toBe(600);
    expect(result.cachedTokens).toBe(400);
    expect(result.outTokens).toBe(500);
    expect(result.cost).toBeCloseTo((600 * 1 + 400 * 0.5 + 500 * 2) / 1e6, 12);
  });

  it("treats missing cached tokens as zero", () => {
    const result = computeCost({ promptTokens: 1000, completionTokens: 500 }, rates);
    expect(result.cachedTokens).toBe(0);
    expect(result.cost).toBeCloseTo((1000 * 1 + 500 * 2) / 1e6, 12);
  });

  it("clamps cached tokens to prompt tokens", () => {
    const result = computeCost(
      { promptTokens: 100, completionTokens: 10, cachedTokens: 999 },
      rates,
    );
    expect(result.cachedTokens).toBe(100);
    expect(result.freshInTokens).toBe(0);
  });
});