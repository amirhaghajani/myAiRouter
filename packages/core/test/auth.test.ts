import { describe, expect, it } from "vitest";
import { generateApiKey, hashApiKey, hashPassword, verifyPassword } from "../src/auth";

describe("password hashing", () => {
  it("round-trips a correct password", () => {
    const stored = hashPassword("s3cret");
    expect(verifyPassword("s3cret", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    const stored = hashPassword("s3cret");
    expect(verifyPassword("nope", stored)).toBe(false);
  });

  it("rejects malformed stored values", () => {
    expect(verifyPassword("x", "garbage")).toBe(false);
  });
});

describe("api keys", () => {
  it("generates a prefixed key whose hash matches", () => {
    const { raw, prefix, hash } = generateApiKey();
    expect(raw.startsWith("sk-")).toBe(true);
    expect(prefix).toBe(raw.slice(0, 11));
    expect(hash).toBe(hashApiKey(raw));
  });
});