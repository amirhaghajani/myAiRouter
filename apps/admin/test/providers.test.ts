import { decryptSecret } from "@ai-router/core/crypto";
import { db, pool } from "@ai-router/core/db";
import { providers, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@prov.test";
const ADMIN_PASSWORD = "admin1234";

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
});

afterAll(async () => {
  await pool.end();
});

describe("admin providers", () => {
  it("lists an empty provider table", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/providers", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("No providers yet");
    await app.close();
  });

  it("creates a provider and stores the token encrypted", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({
      method: "POST",
      url: "/providers",
      headers: { cookie },
      payload: {
        name: "DeepSeek A",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-secret-token",
        budgetRemaining: "12.5",
        currency: "USD",
        status: "active",
      },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/providers");

    const rows = await db.select().from(providers);
    expect(rows).toHaveLength(1);
    expect(rows[0].apiKeyEnc).not.toContain("sk-secret-token");
    expect(decryptSecret(rows[0].apiKeyEnc)).toBe("sk-secret-token");
    await app.close();
  });

  it("never renders the token in list or edit pages", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: "/providers",
      headers: { cookie },
      payload: {
        name: "DeepSeek B",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-visible-token",
        budgetRemaining: "1",
        currency: "USD",
        status: "active",
      },
    });

    const list = await app.inject({ method: "GET", url: "/providers", headers: { cookie } });
    expect(list.body).not.toContain("sk-visible-token");

    const [row] = await db.select().from(providers);
    const edit = await app.inject({
      method: "GET",
      url: `/providers/${row.id}/edit`,
      headers: { cookie },
    });
    expect(edit.body).not.toContain("sk-visible-token");
    await app.close();
  });

  it("keeps the existing token when the edit form is blank", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: "/providers",
      headers: { cookie },
      payload: {
        name: "DeepSeek C",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-original",
        budgetRemaining: "1",
        currency: "USD",
        status: "active",
      },
    });
    const [row] = await db.select().from(providers);

    await app.inject({
      method: "POST",
      url: `/providers/${row.id}`,
      headers: { cookie },
      payload: {
        name: "DeepSeek C",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "",
        budgetRemaining: "2",
        currency: "USD",
        status: "active",
      },
    });

    const [updated] = await db.select().from(providers);
    expect(decryptSecret(updated.apiKeyEnc)).toBe("sk-original");
    expect(Number(updated.budgetRemaining)).toBe(2);
    await app.close();
  });

  it("deletes a provider", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    await app.inject({
      method: "POST",
      url: "/providers",
      headers: { cookie },
      payload: {
        name: "DeepSeek D",
        baseUrl: "https://api.deepseek.com/v1",
        apiKey: "sk-x",
        budgetRemaining: "1",
        currency: "USD",
        status: "active",
      },
    });
    const [row] = await db.select().from(providers);
    await app.inject({ method: "POST", url: `/providers/${row.id}/delete`, headers: { cookie } });
    expect(await db.select().from(providers)).toHaveLength(0);
    await app.close();
  });

  it("forbids non-admins", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/providers" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login");
    await app.close();
  });
});