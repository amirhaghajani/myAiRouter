import { db, pool } from "@ai-router/core/db";
import { createBankAccount, createPaymentRequest } from "@ai-router/core/payments";
import { bankAccounts, paymentRequests, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const EMAIL = "topup@user.test";
let userId: string;
let accountId: string;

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
  await db.delete(paymentRequests);
  await db.delete(bankAccounts);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  const account = await createBankAccount({
    bankName: "Test Bank",
    accountName: "Router",
    accountNumber: "123456",
    iban: "IR00",
    swift: "TEST",
    currency: "USD",
    paymentMethod: "کارت به کارت",
    description: "لطفا به این شماره کارت واریز کنید",
    enabled: true,
  });
  accountId = account.id;
  const user = await createUser({ email: EMAIL, password: "user1234", isAdmin: false });
  userId = user.id;
});

afterAll(async () => {
  await pool.end();
});

describe("user top-up", () => {
  it("creates a request and claims it once", async () => {
    const app = await buildApp();
    const cookie = await login(app);

    const page = await app.inject({ method: "GET", url: "/topup", headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain("شارژ حساب");

    const created = await app.inject({
      method: "POST",
      url: "/api/topup",
      headers: { cookie },
      payload: { amount: "5", bankAccountId: accountId },
    });
    const request = created.json() as { id: string; referenceCode: string };
    expect(request.referenceCode).toMatch(/^AIR-/);

    const beforeClaim = await app.inject({ method: "GET", url: "/topup", headers: { cookie } });
    expect(beforeClaim.body).not.toContain(request.referenceCode);

    const paymentPage = await app.inject({
      method: "GET",
      url: `/topup/${request.id}`,
      headers: { cookie },
    });
    expect(paymentPage.statusCode).toBe(200);
    expect(paymentPage.body).toContain("پرداخت کردم، بررسی");

    const claim = await app.inject({
      method: "POST",
      url: `/api/topup/${request.id}/claim`,
      headers: { cookie },
    });
    expect(claim.statusCode).toBe(200);

    const afterClaim = await app.inject({ method: "GET", url: "/topup", headers: { cookie } });
    expect(afterClaim.body).toContain(request.referenceCode);
    expect(afterClaim.body).toContain("در انتظار بررسی پرداخت");

    const duplicate = await app.inject({
      method: "POST",
      url: `/api/topup/${request.id}/claim`,
      headers: { cookie },
    });
    expect(duplicate.statusCode).toBe(409);
    await app.close();
  });

  it("rejects an invalid amount", async () => {
    const app = await buildApp();
    const cookie = await login(app);
    const res = await app.inject({
      method: "POST",
      url: "/api/topup",
      headers: { cookie },
      payload: { amount: "-1" },
    });
    expect(res.statusCode).toBe(400);
    await app.close();
  });
});