import { db, pool } from "@ai-router/core/db";
import { users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const USER_EMAIL = "user@user.test";

beforeEach(async () => {
  await db.delete(users).where(inArray(users.email, [USER_EMAIL]));
  await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });
});

afterAll(async () => {
  await pool.end();
});

describe("user auth", () => {
  it("serves the login page", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/login" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("Log in");
    await app.close();
  });

  it("logs in and sets a cookie", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: USER_EMAIL, password: "user1234" },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/");
    expect(res.cookies.some((c) => c.name === "token")).toBe(true);
    await app.close();
  });

  it("rejects a bad password", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: USER_EMAIL, password: "wrong" },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login?error=1");
    await app.close();
  });

  it("redirects anonymous users away from the dashboard", async () => {
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/" });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/login");
    await app.close();
  });

  it("shows the dashboard with the balance", async () => {
    const app = await buildApp();
    const login = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: USER_EMAIL, password: "user1234" },
    });
    const cookie = login.cookies.find((c) => c.name === "token")!;
    const res = await app.inject({
      method: "GET",
      url: "/",
      headers: { cookie: `token=${cookie.value}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("Dashboard");
    expect(res.body).toContain("0");
    await app.close();
  });
});