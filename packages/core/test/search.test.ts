import { describe, expect, it } from "vitest";
import { shouldSearch } from "../src/search";

describe("shouldSearch", () => {
  it("detects time-sensitive English keywords", () => {
    expect(shouldSearch("what is today's news?")).toBe(true);
    expect(shouldSearch("latest price of bitcoin")).toBe(true);
  });

  it("detects Persian keywords", () => {
    expect(shouldSearch("اخبار امروز چیست؟")).toBe(true);
    expect(shouldSearch("قیمت دلار")).toBe(true);
  });

  it("ignores normal text", () => {
    expect(shouldSearch("write a poem about the sea")).toBe(false);
    expect(shouldSearch("سلام حال تو چطوره؟")).toBe(false);
  });
});