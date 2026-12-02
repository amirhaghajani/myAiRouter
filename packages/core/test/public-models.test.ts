import { describe, expect, it } from "vitest";
import { computeSellRates } from "../src/public-models";

describe("computeSellRates", () => {
  it("uses the highest enabled provider cost per component", () => {
    const rates = computeSellRates(
      [
        { costIn: "1", costCache: "0.5", costOut: "2", enabled: true, providerStatus: "active" },
        { costIn: "3", costCache: "0.2", costOut: "1", enabled: true, providerStatus: "active" },
      ],
      20,
    );
    expect(rates.costIn).toBe("3.000000");
    expect(rates.costCache).toBe("0.500000");
    expect(rates.costOut).toBe("2.000000");
    expect(rates.sellIn).toBe("3.600000");
    expect(rates.sellOut).toBe("2.400000");
  });

  it("ignores disabled models and providers", () => {
    const rates = computeSellRates(
      [
        { costIn: "1", costCache: "1", costOut: "1", enabled: true, providerStatus: "active" },
        { costIn: "9", costCache: "9", costOut: "9", enabled: false, providerStatus: "active" },
        { costIn: "9", costCache: "9", costOut: "9", enabled: true, providerStatus: "disabled" },
      ],
      0,
    );
    expect(rates.costIn).toBe("1.000000");
    expect(rates.sellIn).toBe("1.000000");
  });
});