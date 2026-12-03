import { grantTestBudget } from "@ai-router/core/accounting";
import { db, pool } from "@ai-router/core/db";
import { users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@tx.test";
const USER_EMAIL = "user@tx.test";
let userId: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>, email: string) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email, password: "user1234" },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(users).where(inArray(users.email, [ADMIN_EMAIL, USER_EMAIL]));
  await createUser({ email: ADMIN_EMAIL, password: "user1234", isAdmin: true });
  const user = await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
  await grantTestBudget(userId, "5", "trial");
});

afterAll(async () => {
  await pool.end();
});

describe("admin transactions page", () => {
  it("lists transactions with the user column", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    const res = await app.inject({ method: "GET", url: "/transactions", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(USER_EMAIL);
    expect(res.body).toContain("test_budget");
    expect(res.body).toContain("trial");
    await app.close();
  });

  it("forbids non-admins", async () => {
    const app = await buildApp();
    const cookie = await login(app, USER_EMAIL);
    const res = await app.inject({ method: "GET", url: "/transactions", headers: { cookie } });
    expect(res.statusCode).toBe(403);
    await app.close();
  });
});