import { db, pool } from "@ai-router/core/db";
import { findUserByApiKey } from "@ai-router/core/keys";
import { apiKeys, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "keys@user.test";
let userId: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: EMAIL, password: "user1234" },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(apiKeys);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  const user = await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
});

afterAll(async () => {
  await pool.end();
});

describe("user API keys", () => {
  it("shows the keys page", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "GET", url: "/keys", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("کلیدهای API");
    expect(res.body).toContain('id="keyDialog"');
    expect(res.body).toContain('id="keyName"');
    expect(res.body).not.toContain("prompt(");
    expect(res.body).not.toContain("alert(");
    await app.close();
  });

  it("requires a name when creating a key", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({ method: "POST", url: "/api/keys", headers: { cookie }, payload: {} });
    expect(res.statusCode).toBe(400);
    await app.close();
  });

  it("creates a key that authenticates, then revokes it", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const created = await app.inject({
      method: "POST",
      url: "/api/keys",
      headers: { cookie },
      payload: { name: "Kilo" },
    });
    const { raw } = created.json() as { raw: string };
    expect(raw.startsWith("sk-")).toBe(true);
    expect(await findUserByApiKey(raw)).not.toBeNull();

    const list = await app.inject({ method: "GET", url: "/api/keys", headers: { cookie } });
    const keys = list.json() as { id: string; name: string }[];
    expect(keys).toHaveLength(1);
    expect(keys[0].name).toBe("Kilo");

    await app.inject({
      method: "POST",
      url: `/api/keys/${keys[0].id}/revoke`,
      headers: { cookie },
    });
    expect(await findUserByApiKey(raw)).toBeNull();
    await app.close();
  });
});