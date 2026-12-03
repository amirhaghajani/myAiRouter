import { db, pool } from "@ai-router/core/db";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { providers, requests, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@usages.test";
const USER_EMAIL = "user@usages.test";
let userId: string;
let providerModelId: string;
let providerName: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: ADMIN_EMAIL, password: "user1234" },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(requests);
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [ADMIN_EMAIL, USER_EMAIL]));
  await createUser({ email: ADMIN_EMAIL, password: "user1234", isAdmin: true });
  const user = await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;

  const provider = await createProvider({
    name: "Usage Provider",
    baseUrl: "https://usage.test/v1",
    apiKey: "sk-usage",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  providerName = provider.name;

  const model = await createProviderModel(provider.id, {
    upstreamModelId: "usage-model",
    clientModelName: "usage-client",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
  providerModelId = model.id;

  const received = new Date("2026-01-01T00:00:00.000Z");
  const sent = new Date("2026-01-01T00:00:01.000Z");
  const providerGot = new Date("2026-01-01T00:00:03.000Z");
  const userSent = new Date("2026-01-01T00:00:03.500Z");

  await db.insert(requests).values({
    userId,
    surface: "api",
    clientModelName: "usage-client",
    providerModelId,
    status: "completed",
    promptTokens: 100,
    completionTokens: 50,
    cachedTokens: 5,
    actualSell: "0.001000",
    actualCost: "0.000400",
    createdAt: received,
    providerSentAt: sent,
    providerReceivedAt: providerGot,
    userSentAt: userSent,
  });
});

afterAll(async () => {
  await pool.end();
});

describe("admin usages page", () => {
  it("shows user, provider and durations", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/usages", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(USER_EMAIL);
    expect(res.body).toContain(providerName);
    expect(res.body).toContain("usage-model");
    expect(res.body).toContain("API");
    expect(res.body).toContain("2000 ms");
    expect(res.body).toContain("500 ms");
    expect(res.body).toContain("0.000600");
    await app.close();
  });

  it("forbids non-admins", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/usages" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login");
    await app.close();
  });
});