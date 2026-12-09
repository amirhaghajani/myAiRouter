import { grantTestBudget } from "@ai-router/core/accounting";
import { db, pool } from "@ai-router/core/db";
import { createProviderModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { conversations, messages, providers, requests, users } from "@ai-router/core/schema";
import { updateProfitPercent } from "@ai-router/core/settings";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { createServer } from "node:http";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "chat@user.test";
let userId: string;
let upstreamHits = 0;
let server: ReturnType<typeof createServer>;
let goodBaseUrl: string;
let app: Awaited<ReturnType<typeof buildApp>> | null = null;
let base = "";
let cookie = "";

async function startApp() {
  app = await buildApp();
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
}

async function login() {
  const res = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: "user1234" }),
    redirect: "manual",
  });
  cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
}

async function api(path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set("cookie", cookie);
  if (init?.body) headers.set("content-type", "application/json");
  return fetch(`${base}${path}`, { ...init, headers });
}

beforeAll(async () => {
  server = createServer((req, res) => {
    upstreamHits++;
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      res.setHeader("content-type", "text/event-stream");
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "سلام" } }] })}\n\n`);
      res.write(
        `data: ${JSON.stringify({
          choices: [{ delta: { content: " دنیا" } }],
          usage: { prompt_tokens: 100, completion_tokens: 50 },
        })}\n\n`,
      );
      res.write("data: [DONE]\n\n");
      res.end();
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
  await db.delete(messages);
  await db.delete(conversations);
  await db.delete(requests);
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  await updateProfitPercent("0");

  const user = await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
  await grantTestBudget(userId, "10");

  const provider = await createProvider({
    name: "Chat Provider",
    baseUrl: goodBaseUrl,
    apiKey: "sk-chat",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  await createProviderModel(provider.id, {
    upstreamModelId: "chat-model",
    clientModelName: "chat-client",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });

  await startApp();
  await login();
});

afterEach(async () => {
  if (app) await app.close();
  app = null;
});

describe("chat site", () => {
  it("creates a conversation and streams a message with token/cost meta", async () => {
    const created = await api("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ clientModelName: "chat-client" }),
    });
    const conv = await created.json();

    const res = await api(`/api/conversations/${conv.id}/messages`, {
      method: "POST",
      body: JSON.stringify({ content: "سلام" }),
    });
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(text).toContain("سلام");
    expect(text).toContain('"type":"meta"');
    expect(text).toContain('"promptTokens":100');
    expect(upstreamHits).toBe(1);

    const rows = await db.select().from(messages);
    expect(rows).toHaveLength(2);
    const [request] = await db.select().from(requests);
    expect(request.status).toBe("completed");
  });

  it("renders the accessible edit dialog without prompt usage", async () => {
    const page = await api("/chat");
    const html = await page.text();
    expect(page.status).toBe(200);
    expect(html).toContain('id="editDialog"');
    expect(html).toContain('id="editText"');
    expect(html).toContain("conv-main");
    expect(html).not.toContain("prompt(");
    expect(html).not.toContain("alert(");
  });

  it("returns messages with usage and changes model", async () => {
    const created = await api("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ clientModelName: "chat-client" }),
    });
    const conv = await created.json();

    const patch = await api(`/api/conversations/${conv.id}`, {
      method: "PATCH",
      body: JSON.stringify({ clientModelName: "chat-client" }),
    });
    expect(patch.status).toBe(200);

    const detail = await api(`/api/conversations/${conv.id}`);
    const data = await detail.json();
    expect(data.conversation.clientModelName).toBe("chat-client");
    expect(Array.isArray(data.messages)).toBe(true);
  });
});