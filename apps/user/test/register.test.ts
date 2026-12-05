import { db, pool } from "@ai-router/core/db";
import { users } from "@ai-router/core/schema";
import { findUserByEmail } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "new@user.test";

beforeEach(async () => {
  await db.delete(users).where(inArray(users.email, [EMAIL]));
});

afterAll(async () => {
  await pool.end();
});

async function register(app: Awaited<ReturnType<typeof buildApp>>) {
  const spy = vi.spyOn(console, "log").mockImplementation(() => {});
  const res = await app.inject({
    method: "POST",
    url: "/register",
    payload: { email: EMAIL, password: "password1" },
  });
  const call = spy.mock.calls.find((c) => String(c[0]).includes("Verification code for"));
  spy.mockRestore();
  const code = call ? /: (\d{6})/.exec(String(call[0]))?.[1] ?? "" : "";
  return { res, code };
}

describe("user signup with email verification", () => {
  it("registers and sends a verification code", async () => {
    const app = await buildApp();
    const { res, code } = await register(app);
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/verify?email=new%40user.test");
    expect(code).toMatch(/^\d{6}$/);

    const user = await findUserByEmail(EMAIL);
    expect(user).not.toBeNull();
    expect(user!.emailVerified).toBe(false);
    expect(Number(user!.creditBalance)).toBe(0);
    await app.close();
  });

  it("blocks login until the email is verified", async () => {
    const app = await buildApp();
    await register(app);
    const res = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: EMAIL, password: "password1" },
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe("/verify?email=new%40user.test");
    await app.close();
  });

  it("verifies the code and allows login", async () => {
    const app = await buildApp();
    const { code } = await register(app);

    const wrong = await app.inject({
      method: "POST",
      url: "/verify",
      payload: { email: EMAIL, code: "000000" },
    });
    expect(wrong.statusCode).toBe(200);
    expect(wrong.body).toContain("نامعتبر");

    const ok = await app.inject({
      method: "POST",
      url: "/verify",
      payload: { email: EMAIL, code },
    });
    expect(ok.statusCode).toBe(302);
    expect(ok.headers.location).toBe("/login?registered=1");

    const user = await findUserByEmail(EMAIL);
    expect(user!.emailVerified).toBe(true);

    const login = await app.inject({
      method: "POST",
      url: "/login",
      payload: { email: EMAIL, password: "password1" },
    });
    expect(login.statusCode).toBe(302);
    expect(login.headers.location).toBe("/");
    await app.close();
  });

  it("rejects duplicate emails", async () => {
    const app = await buildApp();
    await register(app);
    const res = await app.inject({
      method: "POST",
      url: "/register",
      payload: { email: EMAIL, password: "password1" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("قبلاً");
    await app.close();
  });

  it("rejects a short password", async () => {
    const app = await buildApp();
    const res = await app.inject({
      method: "POST",
      url: "/register",
      payload: { email: EMAIL, password: "123" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("حداقل");
    await app.close();
  });
});