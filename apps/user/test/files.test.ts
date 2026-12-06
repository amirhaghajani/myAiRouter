import { db, pool } from "@ai-router/core/db";
import { chatFiles, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "files@user.test";
const OTHER_EMAIL = "other@user.test";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

let app: Awaited<ReturnType<typeof buildApp>> | null = null;
let base = "";

async function start() {
  app = await buildApp();
  await app.listen({ port: 0, host: "127.0.0.1" });
  const address = app.server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  base = `http://127.0.0.1:${port}`;
}

async function login(email: string) {
  const res = await fetch(`${base}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "user1234" }),
    redirect: "manual",
  });
  return res.headers.get("set-cookie")?.split(";")[0] ?? "";
}

beforeEach(async () => {
  await db.delete(chatFiles);
  await db.delete(users).where(inArray(users.email, [EMAIL, OTHER_EMAIL]));
  await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  await createUser({ email: OTHER_EMAIL, password: "user1234", isAdmin: false });
  await start();
});

afterEach(async () => {
  if (app) await app.close();
  app = null;
});

afterAll(async () => {
  await pool.end();
});

describe("chat files", () => {
  it("uploads an image and serves it to the owner", async () => {
    const cookie = await login(EMAIL);
    const form = new FormData();
    form.append("file", new Blob([PNG], { type: "image/png" }), "pixel.png");
    const res = await fetch(`${base}/api/files`, {
      method: "POST",
      headers: { cookie },
      body: form,
    });
    expect(res.status).toBe(200);
    const data = await res.json() as { id: string; url: string };
    expect(data.id).toBeTruthy();

    const file = await fetch(`${base}${data.url}`, { headers: { cookie } });
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("image/png");
  });

  it("rejects non-image uploads", async () => {
    const cookie = await login(EMAIL);
    const form = new FormData();
    form.append("file", new Blob([Buffer.from("hello")], { type: "text/plain" }), "a.txt");
    const res = await fetch(`${base}/api/files`, {
      method: "POST",
      headers: { cookie },
      body: form,
    });
    expect(res.status).toBe(400);
  });

  it("requires auth and blocks other users", async () => {
    const cookie = await login(EMAIL);
    const form = new FormData();
    form.append("file", new Blob([PNG], { type: "image/png" }), "pixel.png");
    const uploaded = await (await fetch(`${base}/api/files`, {
      method: "POST",
      headers: { cookie },
      body: form,
    })).json() as { url: string };

    const anon = await fetch(`${base}${uploaded.url}`);
    expect(anon.status).toBe(401);

    const otherCookie = await login(OTHER_EMAIL);
    const other = await fetch(`${base}${uploaded.url}`, { headers: { cookie: otherCookie } });
    expect(other.status).toBe(404);
  });
});