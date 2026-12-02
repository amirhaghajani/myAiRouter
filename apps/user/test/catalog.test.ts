import { db, pool } from "@ai-router/core/db";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { providers, users } from "@ai-router/core/schema";
import { updateProfitPercent } from "@ai-router/core/settings";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const USER_EMAIL = "user@catalog.test";

beforeEach(async () => {
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [USER_EMAIL]));
  await updateProfitPercent("20");
  await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });

  const provider = await createProvider({
    name: "Catalog Provider",
    baseUrl: "https://api.catalog.test/v1",
    apiKey: "sk-catalog",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });

  await createProviderModel(provider.id, {
    upstreamModelId: "cheap",
    clientModelName: "deepseek-chat",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
  await createProviderModel(provider.id, {
    upstreamModelId: "pricey",
    clientModelName: "deepseek-chat",
    costIn: "2",
    costCache: "2",
    costOut: "2",
    priority: 2,
    enabled: true,
    status: "active",
  });
});

afterAll(async () => {
  await pool.end();
});

describe("user catalog", () => {
  it("returns one deduped model with the highest-cost sell price", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/v1/models" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.object).toBe("list");
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe("deepseek-chat");
    expect(body.data[0].sell_out_per_1m).toBeCloseTo(2.4, 6);
    await app.close();
  });

  it("renders a read-only catalog page", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/models" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("deepseek-chat");
    await app.close();
  });
});