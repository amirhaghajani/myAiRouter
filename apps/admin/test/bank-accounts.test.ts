import { db, pool } from "@ai-router/core/db";
import { createCurrency, listBankAccounts } from "@ai-router/core/payments";
import { bankAccounts, currencies, users } from "@ai-router/core/schema";
import { createUser } from "@ai-router/core/users";
import { inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

const ADMIN_EMAIL = "admin@bank.test";
let currencyId: string;

async function login(app: Awaited<ReturnType<typeof buildApp>>) {
  const res = await app.inject({
    method: "POST",
    url: "/login",
    payload: { email: ADMIN_EMAIL, password: "user1234" },
  });
  const cookie = res.cookies.find((c) => c.name === "token")!;
  return `token=${cookie.value}`;
}

beforeEach(async () => {
  await db.delete(bankAccounts);
  await db.delete(currencies);
  await db.delete(users).where(inArray(users.email, [ADMIN_EMAIL]));
  const currency = await createCurrency({ code: "USD", name: "دلار", rate: "1", enabled: true });
  currencyId = currency.id;
  await createUser({ email: ADMIN_EMAIL, password: "user1234", isAdmin: true });
});

afterAll(async () => {
  await pool.end();
});

describe("admin bank accounts", () => {
  it("creates and edits an account with a long currency", async () => {
    const app = await buildApp();
    const cookie = await login(app);

    const create = await app.inject({
      method: "POST",
      url: "/bank-accounts",
      headers: { cookie },
      payload: {
        bankName: "Bank",
        accountName: "Router",
        accountNumber: "1234-5678",
        iban: "",
        swift: "",
        currencyId,
        enabled: "true",
      },
    });
    expect(create.statusCode).toBe(302);

    const [account] = await listBankAccounts();
    const update = await app.inject({
      method: "POST",
      url: `/bank-accounts/${account.id}`,
      headers: { cookie },
      payload: {
        bankName: "Bank",
        accountName: "Router",
        accountNumber: "1234-5678",
        iban: "",
        swift: "",
        currencyId,
        enabled: "true",
      },
    });
    expect(update.statusCode).toBe(302);

    const page = await app.inject({ method: "GET", url: "/bank-accounts", headers: { cookie } });
    expect(page.body).toContain("دلار");
    await app.close();
  });
});