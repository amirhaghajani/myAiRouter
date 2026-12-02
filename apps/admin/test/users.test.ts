import { db, pool } from "@ai-router/core/db";
import { creditTransactions, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@users.test";
const USER_EMAIL = "user@users.test";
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
});

afterAll(async () => {
  await pool.end();
});

describe("admin users page", () => {
  it("lists users with their credit", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    const res = await app.inject({ method: "GET", url: "/users", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(USER_EMAIL);
    await app.close();
  });

  it("grants test budget as a transaction", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    const res = await app.inject({
      method: "POST",
      url: `/users/${userId}/grant`,
      headers: { cookie },
      payload: { amount: "5", note: "trial" },
    });
    expect(res.statusCode).toBe(302);

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(5);

    const txs = await db
      .select()
      .from(creditTransactions)
      .where(eq(creditTransactions.userId, userId));
    expect(txs).toHaveLength(1);
    expect(txs[0].kind).toBe("test_budget");
    await app.close();
  });

  it("forbids non-admins", async () => {
    const app = await buildApp();
    const cookie = await login(app, USER_EMAIL);
    const res = await app.inject({ method: "GET", url: "/users", headers: { cookie } });
    expect(res.statusCode).toBe(403);
    await app.close();
  });

  it("deactivates a user and blocks their login", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    await app.inject({
      method: "POST",
      url: `/users/${userId}/status`,
      headers: { cookie },
      payload: { status: "disabled" },
    });

    const relogin = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: USER_EMAIL, password: "user1234" },
    });
    expect(relogin.statusCode).toBe(302);
    expect(relogin.headers.location).toBe("/login?error=1");
    await app.close();
  });

  it("deletes a user", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    await app.inject({
      method: "POST",
      url: `/users/${userId}/delete`,
      headers: { cookie },
    });
    const rows = await db.select().from(users).where(eq(users.id, userId));
    expect(rows).toHaveLength(0);
    await app.close();
  });

  it("refuses to deactivate or delete the current admin", async () => {
    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    const [admin] = await db.select().from(users).where(eq(users.email, ADMIN_EMAIL));

    const deactivate = await app.inject({
      method: "POST",
      url: `/users/${admin.id}/status`,
      headers: { cookie },
      payload: { status: "disabled" },
    });
    expect(deactivate.statusCode).toBe(400);

    const del = await app.inject({
      method: "POST",
      url: `/users/${admin.id}/delete`,
      headers: { cookie },
    });
    expect(del.statusCode).toBe(400);
    await app.close();
  });
});