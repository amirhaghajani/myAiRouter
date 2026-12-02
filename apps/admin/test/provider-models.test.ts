import { db, pool } from "@ai-router/core/db";
import {
  createProviderModel,
  listProviderModels,
} from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import {
  providerModelCostHistory,
  providerModels,
  providers,
  users,
} from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@pm.test";
const ADMIN_PASSWORD = "admin1234";
let providerId: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [ADMIN_EMAIL]));
  await createUser({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, isAdmin: true });
  const provider = await createProvider({
    name: "Provider X",
    baseUrl: "https://api.example.com/v1",
    apiKey: "sk-x",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  providerId = provider.id;
});

afterAll(async () => {
  await pool.end();
});

describe("admin provider models", () => {
  it("shows an empty model list", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({
      method: "GET",
      url: `/providers/${providerId}/models`,
      headers: { cookie },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("No models yet");
    await app.close();
  });

  it("creates a model and writes a cost-history row", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({
      method: "POST",
      url: `/providers/${providerId}/models`,
      headers: { cookie },
      payload: {
        upstreamModelId: "deepseek-v4.1-flash",
        costIn: "1",
        costCache: "0.5",
        costOut: "2",
        priority: "10",
        enabled: "true",
        status: "active",
      },
    });
    expect(res.statusCode).toBe(302);

    const models = await listProviderModels(providerId);
    expect(models).toHaveLength(1);
    expect(models[0].upstreamModelId).toBe("deepseek-v4.1-flash");

    const history = await db
      .select()
      .from(providerModelCostHistory)
      .where(inArray(providerModelCostHistory.providerModelId, [models[0].id]));
    expect(history).toHaveLength(1);
    await app.close();
  });

  it("orders models by priority", async () => {
    await createProviderModel(providerId, {
      upstreamModelId: "model-low",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 20,
      enabled: true,
      status: "active",
    });
    await createProviderModel(providerId, {
      upstreamModelId: "model-high",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 5,
      enabled: true,
      status: "active",
    });

    const models = await listProviderModels(providerId);
    expect(models.map((m) => m.upstreamModelId)).toEqual(["model-high", "model-low"]);
  });

  it("writes a new history row when cost changes", async () => {
    const model = await createProviderModel(providerId, {
      upstreamModelId: "model-a",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: `/providers/${providerId}/models/${model.id}`,
      headers: { cookie },
      payload: {
        upstreamModelId: "model-a",
        costIn: "3",
        costCache: "1",
        costOut: "1",
        priority: "1",
        enabled: "true",
        status: "active",
      },
    });

    const history = await db
      .select()
      .from(providerModelCostHistory)
      .where(inArray(providerModelCostHistory.providerModelId, [model.id]));
    expect(history).toHaveLength(2);
    expect(Number(history[1].costIn)).toBe(3);
    await app.close();
  });

  it("deletes a model", async () => {
    const model = await createProviderModel(providerId, {
      upstreamModelId: "model-del",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: `/providers/${providerId}/models/${model.id}/delete`,
      headers: { cookie },
    });

    expect(await db.select().from(providerModels)).toHaveLength(0);
    await app.close();
  });

  it("forbids anonymous users", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: `/providers/${providerId}/models` });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login");
    await app.close();
  });
});