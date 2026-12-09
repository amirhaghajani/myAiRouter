import { grantTestBudget } from "@ai-router/core/accounting";
import { db, pool } from "@ai-router/core/db";
import { users, requests } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const USER_EMAIL = "user@dash.test";
let userId: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: USER_EMAIL, password: "user1234" },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(users).where(inArray(users.email, [USER_EMAIL]));
  const user = await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
  await grantTestBudget(userId, "5", "welcome");
  await db.insert(requests).values({
    userId,
    surface: "api",
    clientModelName: "chat-model",
    status: "completed",
    promptTokens: 10,
    completionTokens: 5,
    cachedTokens: 1,
    actualSell: "0.001000",
  });
});

afterAll(async () => {
  await pool.end();
});

describe("user dashboard", () => {
  it("renders chart fallbacks and shared UI helpers", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('id="modelSummary"');
    expect(res.body).toContain('id="keySummary"');
    expect(res.body).toContain('id="surfaceSummary"');
    expect(res.body).toContain("window.apiFetch");
    expect(res.body).toContain("window.toast");
    expect(res.body).not.toContain("alert(");
    expect(res.body).not.toContain("prompt(");
    await app.close();
  });

  it("shows balance and transaction history", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/wallet", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("پرداخت و مصرف");
    expect(res.body).toContain("5.000000");
    expect(res.body).toContain("بودجه تست");
    expect(res.body).toContain("welcome");
    expect(res.body).toContain("مصرف");
    expect(res.body).toContain("chat-model");
    await app.close();
  });
});