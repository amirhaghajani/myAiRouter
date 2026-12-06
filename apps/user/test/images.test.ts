import { grantTestBudget } from "@ai-router/core/accounting";
import { db, pool } from "@ai-router/core/db";
import { createApiKey } from "@ai-router/core/keys";
import { createProviderModel, upsertClientModel } from "@ai-router/core/provider-models";
import { createProvider } from "@ai-router/core/providers";
import { clientModels, providers, requests, users } from "@ai-router/core/schema";
import { updateProfitPercent } from "@ai-router/core/settings";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { createServer } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "image@user.test";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
let server: ReturnType<typeof createServer>;
let providerBase: string;
let userId: string;
let apiKey: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: [{ b64_json: PNG.toString("base64"), revised_prompt: "a cat" }] }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  providerBase = `http://127.0.0.1:${port}/v1`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

beforeEach(async () => {
  await db.delete(requests);
  await db.delete(providers);
  await db.delete(clientModels);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  await updateProfitPercent("0");
  const user = await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
  apiKey = await createApiKey(userId);
  await grantTestBudget(userId, "10");
  await upsertClientModel("img-client", false, false, true);
  const provider = await createProvider({
    name: "Image Provider",
    baseUrl: providerBase,
    apiKey: "sk-image",
    budgetRemaining: "100",
    currency: "USD",
    status: "active",
  });
  await createProviderModel(provider.id, {
    upstreamModelId: "dall-e",
    clientModelName: "img-client",
    costIn: "1",
    costCache: "1",
    costOut: "1",
    priority: 1,
    enabled: true,
    status: "active",
  });
});

describe("image generation", () => {
  it("generates an image and returns a stored URL", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/images/generations",
      headers: { authorization: `Bearer ${apiKey}` },
      payload: { model: "img-client", prompt: "a cat" },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { data: { url: string }[] };
    expect(body.data[0].url).toMatch(/^\/api\/files\//);

    const login = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: EMAIL, password: "user1234" },
    });
    const cookie = login.cookies.find((c) => c.name === "token")!.value;
    const file = await app.inject({
      method: "GET",
      url: body.data[0].url,
      headers: { cookie: `token=${cookie}` },
    });
    expect(file.statusCode).toBe(200);
    await app.close();
  });

  it("returns 404 for an unknown model", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/v1/images/generations",
      headers: { authorization: `Bearer ${apiKey}` },
      payload: { model: "nope", prompt: "x" },
    });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});