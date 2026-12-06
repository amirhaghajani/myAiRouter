import { db, pool } from "@ai-router/core/db";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { updateProfitPercent } from "@ai-router/core/settings";
import { profitHistory, providers, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@models.test";
const ADMIN_PASSWORD = "admin1234";
let providerA: string;
let providerB: string;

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
  await updateProfitPercent("0");
  await createUser({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, isAdmin: true });
  const a = await createProvider({
    name: "Alpha Provider",
    baseUrl: "https://a.example.com/v1",
    apiKey: "sk-a",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  const b = await createProvider({
    name: "Beta Provider",
    baseUrl: "https://b.example.com/v1",
    apiKey: "sk-b",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  providerA = a.id;
  providerB = b.id;
});

afterAll(async () => {
  await pool.end();
});

describe("admin models page", () => {
  it("lists models sorted by name with the provider column", async () => {
    await createProviderModel(providerA, {
      upstreamModelId: "zeta-model",
      clientModelName: "client-zeta",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });
    await createProviderModel(providerB, {
      upstreamModelId: "alpha-model",
      clientModelName: "client-alpha",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("Alpha Provider");
    expect(res.body).toContain("Client model name");
    expect(res.body).toContain("client-alpha");
    expect(res.body).toContain("Beta Provider");
    expect(res.body.indexOf("alpha-model")).toBeLessThan(res.body.indexOf("zeta-model"));
    await app.close();
  });

  it("creates a model through the modal form target", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({
      method: "POST",
      url: "/models",
      headers: { cookie },
      payload: {
        providerId: providerA,
        upstreamModelId: "new-model",
        clientModelName: "client-new",
        costIn: "1",
        costCache: "0.5",
        costOut: "2",
        priority: "5",
        enabled: "true",
        status: "active",
      },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/models");

    const page = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(page.body).toContain("new-model");
    await app.close();
  });

  it("updates a model without changing its provider", async () => {
    const model = await createProviderModel(providerA, {
      upstreamModelId: "edit-me",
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
      url: `/models/${model.id}`,
      headers: { cookie },
      payload: {
        upstreamModelId: "edit-me",
        clientModelName: "client-edit",
        costIn: "9",
        costCache: "1",
        costOut: "1",
        priority: "1",
        enabled: "true",
        status: "active",
      },
    });

    const page = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(page.body).toContain("9.0000");
    expect(page.body).toContain("Alpha Provider");
    await app.close();
  });

  it("deletes a model", async () => {
    const model = await createProviderModel(providerA, {
      upstreamModelId: "delete-me",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({ method: "POST", url: `/models/${model.id}/delete`, headers: { cookie } });
    const page = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(page.body).not.toContain("delete-me");
    await app.close();
  });

  it("updates the global profit and shows client prices", async () => {
    await createProviderModel(providerA, {
      upstreamModelId: "profit-model",
      costIn: "1",
      costCache: "1",
      costOut: "2",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: "/settings/profit",
      headers: { cookie },
      payload: { profitPercent: "20" },
    });

    const page = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(page.body).toContain("1.2000");
    expect(page.body).toContain("2.4000");

    const history = await db.select().from(profitHistory);
    expect(history.some((h) => Number(h.profitPercent) === 20)).toBe(true);
    await app.close();
  });

  it("shows a capability badge", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: "/models",
      headers: { cookie },
      payload: {
        providerId: providerA,
        upstreamModelId: "vision-model",
        clientModelName: "vision-client",
        costIn: "1",
        costCache: "1",
        costOut: "1",
        priority: "1",
        supportsText: "true",
        supportsImageInput: "true",
        supportsImageGeneration: "true",
        enabled: "true",
        status: "active",
      },
    });
    const page = await app.inject({ method: "GET", url: "/models", headers: { cookie } });
    expect(page.body).toContain("text+vision+image-gen");
    await app.close();
  });

  it("forbids anonymous users", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/models" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login");
    await app.close();
  });
});