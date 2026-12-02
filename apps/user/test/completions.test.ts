import { grantTestBudget } from "@ai-router/core/accounting";
import { createApiKey } from "@ai-router/core/keys";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { db, pool } from "@ai-router/core/db";
import { providers, requests, users } from "@ai-router/core/schema";
import { updateProfitPercent } from "@ai-router/core/settings";
import { createUser } from "@ai-router/core/users";
import { eq, inArray } from "drizzle-orm";
import { createServer } from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "user@completion.test";
const POOR_EMAIL = "poor@completion.test";
let userId: string;
let apiKey: string;
let goodProviderId: string;
let goodModelId: string;
let badProviderId: string;
let upstreamHits = 0;
let server: ReturnType<typeof createServer>;
let goodBaseUrl: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    upstreamHits++;
    req.on("data", () => {});
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          id: "fake",
          choices: [{ message: { role: "assistant", content: "hi" } }],
          usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
        }),
      );
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  goodBaseUrl = `http://127.0.0.1:${port}/v1`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

beforeEach(async () => {
  upstreamHits = 0;
  await db.delete(requests);
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [EMAIL, POOR_EMAIL]));
  await updateProfitPercent("0");

  const user = await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
  apiKey = await createApiKey(userId);
  await grantTestBudget(userId, "10");

  const good = await createProvider({
    name: "Good Provider",
    baseUrl: goodBaseUrl,
    apiKey: "sk-good",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  goodProviderId = good.id;

  const bad = await createProvider({
    name: "Bad Provider",
    baseUrl: "http://127.0.0.1:1/v1",
    apiKey: "sk-bad",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  badProviderId = bad.id;

  await createProviderModel(bad.id, {
    upstreamModelId: "bad-model",
    clientModelName: "chat-model",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
  const goodModel = await createProviderModel(good.id, {
    upstreamModelId: "good-model",
    clientModelName: "chat-model",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 2,
    enabled: true,
    status: "active",
  });
  goodModelId = goodModel.id;
});

afterEach(async () => {
  await db.delete(requests);
});

describe("POST /v1/chat/completions", () => {
  it("routes, charges once, and fails over from a dead provider", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${apiKey}`, "idempotency-key": "k1" },
      payload: {
        model: "chat-model",
        messages: [{ role: "user", content: "hello" }],
        max_tokens: 10,
      },
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as { model: string }).model).toBe("chat-model");
    expect(upstreamHits).toBe(1);

    const [user] = await db.select().from(users).where(inArray(users.id, [userId]));
    expect(Number(user.creditBalance)).toBeLessThan(10);

    const rows = await db.select().from(requests);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("completed");
    expect(rows[0].providerModelId).toBe(goodModelId);
    expect(rows[0].promptTokens).toBe(100);
    expect(rows[0].completionTokens).toBe(50);
    await app.close();
  });

  it("replays a duplicate idempotency key without a second upstream call", async () => {
    const app = await buildApp();
    const payload = {
      model: "chat-model",
      messages: [{ role: "user", content: "hello" }],
      max_tokens: 10,
    };
    const first = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${apiKey}`, "idempotency-key": "dup" },
      payload,
    });
    const second = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${apiKey}`, "idempotency-key": "dup" },
      payload,
    });
    expect(second.statusCode).toBe(200);
    expect(second.headers["idempotent-replay"]).toBe("true");
    expect(second.body).toBe(first.body);
    expect(upstreamHits).toBe(1);
    await app.close();
  });

  it("returns 402 when the user has no credit", async () => {
    const poor = await createUser({ email: POOR_EMAIL, password: "user1234", isAdmin: false });
    const poorKey = await createApiKey(poor.id);
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${poorKey}` },
      payload: { model: "chat-model", messages: [{ role: "user", content: "hi" }] },
    });
    expect(res.statusCode).toBe(402);
    await app.close();
  });

  it("refunds the user when every provider fails", async () => {
    await db
      .update(providers)
      .set({ budgetRemaining: "0" })
      .where(eq(providers.id, goodProviderId));
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${apiKey}`, "idempotency-key": "fail" },
      payload: { model: "chat-model", messages: [{ role: "user", content: "hi" }] },
    });
    expect(res.statusCode).toBe(502);
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(10);
    await app.close();
  });

  it("returns 503 when all providers are exhausted", async () => {
    await db
      .update(providers)
      .set({ budgetRemaining: "0" })
      .where(inArray(providers.id, [goodProviderId, badProviderId]));
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/chat/completions",
      headers: { authorization: `Bearer ${apiKey}` },
      payload: { model: "chat-model", messages: [{ role: "user", content: "hi" }] },
    });
    expect(res.statusCode).toBe(503);
    await app.close();
  });
});