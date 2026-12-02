import { describe, expect, it } from "vitest";
import { computeSellRates } from "../src/public-models";

const active = (cost: number) => ({
  costIn: String(cost),
  costCache: String(cost),
  costOut: String(cost),
  enabled: true,
  providerStatus: "active",
  status: "active",
});

describe("computeSellRates", () => {
  it("uses the highest enabled provider cost per component", () => {
    const rates = computeSellRates(
      [
        { ...active(1), costCache: "0.5", costOut: "2" },
        { ...active(3), costCache: "0.2", costOut: "1" },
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
        active(1),
        { ...active(9), enabled: false },
        { ...active(9), providerStatus: "disabled" },
        { ...active(9), status: "disabled" },
      ],
      0,
    );
    expect(rates.costIn).toBe("1.000000");
    expect(rates.sellIn).toBe("1.000000");
  });
});