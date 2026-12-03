import { db, pool } from "@ai-router/core/db";
import {
  claimPaymentRequest,
  createBankAccount,
  createPaymentRequest,
} from "@ai-router/core/payments";
import { bankAccounts, paymentRequests, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@pay.test";
const USER_EMAIL = "user@pay.test";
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
  await db.delete(paymentRequests);
  await db.delete(bankAccounts);
  await db.delete(users).where(inArray(users.email, [ADMIN_EMAIL, USER_EMAIL]));
  await createBankAccount({
    bankName: "Test Bank",
    accountName: "Router",
    accountNumber: "123456",
    currency: "USD",
    enabled: true,
  });
  await createUser({ email: ADMIN_EMAIL, password: "user1234", isAdmin: true });
  const user = await createUser({ email: USER_EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
});

afterAll(async () => {
  await pool.end();
});

describe("admin payments", () => {
  it("shows claims and approves with a credit", async () => {
    const request = await createPaymentRequest(userId, "5", "USD");
    await claimPaymentRequest(userId, request.id, new Date());

    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    const page = await app.inject({ method: "GET", url: "/payments", headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain(request.referenceCode);

    const approve = await app.inject({
      method: "POST",
      url: `/payments/${request.id}/approve`,
      headers: { cookie },
      payload: { creditedAmount: "5", note: "ok" },
    });
    expect(approve.statusCode).toBe(302);

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(5);

    const [row] = await db.select().from(paymentRequests);
    expect(row.status).toBe("approved");
    await app.close();
  });

  it("rejects a claim without crediting", async () => {
    const request = await createPaymentRequest(userId, "5", "USD");
    await claimPaymentRequest(userId, request.id, new Date());

    const app = await buildApp();
    const cookie = await login(app, ADMIN_EMAIL);
    await app.inject({
      method: "POST",
      url: `/payments/${request.id}/reject`,
      headers: { cookie },
      payload: { note: "no" },
    });

    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(0);
    const [row] = await db.select().from(paymentRequests);
    expect(row.status).toBe("rejected");
    await app.close();
  });
});