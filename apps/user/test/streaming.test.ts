import { grantTestBudget } from "@ai-router/core/accounting";
import { db, pool } from "@ai-router/core/db";
import { createApiKey } from "@ai-router/core/keys";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { providers, requests, users } from "@ai-router/core/schema";
import { updateProfitPercent } from "@ai-router/core/settings";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { createServer } from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "stream@completion.test";
const POOR_EMAIL = "poor-stream@completion.test";
let userId: string;
let apiKey: string;
let goodProviderId: string;
let goodModelId: string;
let badProviderId: string;
let upstreamHits = 0;
let server: ReturnType<typeof createServer>;
let goodBaseUrl: string;
let app: Awaited<ReturnType<typeof buildApp>> | null = null;
let base = "";

async function startApp() {
  app = await buildApp();
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
}

async function post(payload: unknown, key = apiKey, idempotencyKey?: string) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    authorization: `Bearer ${key}`,
  };
  if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
  const res = await fetch(`${base}/v1/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  return { status: res.status, text: await res.text() };
}

beforeAll(async () => {
  server = createServer((req, res) => {
    upstreamHits++;
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const parsed = JSON.parse(body || "{}") as { stream?: boolean };
      if (parsed.stream) {
        res.setHeader("content-type", "text/event-stream");
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "hi" } }] })}\n\n`);
        res.write(
          `data: ${JSON.stringify({
            choices: [{ delta: { content: " there" } }],
            usage: { prompt_tokens: 100, completion_tokens: 50 },
          })}\n\n`,
        );
        res.write("data: [DONE]\n\n");
        res.end();
        return;
      }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content: "hi" } }] }));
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
    name: "Stream Good",
    baseUrl: goodBaseUrl,
    apiKey: "sk-good",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  goodProviderId = good.id;

  const bad = await createProvider({
    name: "Stream Bad",
    baseUrl: "http://127.0.0.1:1/v1",
    apiKey: "sk-bad",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  badProviderId = bad.id;

  await createProviderModel(bad.id, {
    upstreamModelId: "bad-model",
    clientModelName: "stream-model",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
  const goodModel = await createProviderModel(good.id, {
    upstreamModelId: "good-model",
    clientModelName: "stream-model",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 2,
    enabled: true,
    status: "active",
  });
  goodModelId = goodModel.id;

  await startApp();
});

afterEach(async () => {
  if (app) await app.close();
  app = null;
  await db.delete(requests);
});

describe("streaming completions", () => {
  it("streams chunks and stores the raw response", async () => {
    const res = await post(
      { model: "stream-model", stream: true, messages: [{ role: "user", content: "hi" }] },
      apiKey,
      "s1",
    );
    expect(res.status).toBe(200);
    expect(res.text).toContain("there");
    expect(res.text).toContain("[DONE]");
    expect(upstreamHits).toBe(1);

    const [row] = await db.select().from(requests);
    expect(row.status).toBe("completed");
    expect(row.stream).toBe(true);
    expect(row.providerModelId).toBe(goodModelId);
  });

  it("replays the stored stream for a duplicate key", async () => {
    const payload = { model: "stream-model", stream: true, messages: [{ role: "user", content: "hi" }] };
    const first = await post(payload, apiKey, "dup");
    const second = await post(payload, apiKey, "dup");
    expect(second.status).toBe(200);
    expect(second.text).toBe(first.text);
    expect(upstreamHits).toBe(1);
  });

  it("fails over before the first token", async () => {
    const res = await post({
      model: "stream-model",
      stream: true,
      messages: [{ role: "user", content: "hi" }],
    });
    expect(res.status).toBe(200);
    expect(res.text).toContain("there");
    expect(upstreamHits).toBe(1);
    const [row] = await db.select().from(requests);
    expect(row.providerModelId).toBe(goodModelId);
  });

  it("returns 402 when the user has no credit", async () => {
    const poor = await createUser({ email: POOR_EMAIL, password: "user1234", isAdmin: false });
    const poorKey = await createApiKey(poor.id);
    const res = await post(
      { model: "stream-model", stream: true, messages: [{ role: "user", content: "hi" }] },
      poorKey,
    );
    expect(res.status).toBe(402);
  });

  it("returns 503 when all providers are exhausted", async () => {
    await db
      .update(providers)
      .set({ budgetRemaining: "0" })
      .where(inArray(providers.id, [goodProviderId, badProviderId]));
    const res = await post({
      model: "stream-model",
      stream: true,
      messages: [{ role: "user", content: "hi" }],
    });
    expect(res.status).toBe(503);
  });
});