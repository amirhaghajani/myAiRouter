import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  grantTestBudget,
  refundUserCredit,
  reserveProviderBudget,
  reserveUserCredit,
  settleUserCredit,
} from "../src/accounting";
import { db, pool } from "../src/db";
import { createProvider } from "../src/providers";
import { creditTransactions, providers, users } from "../src/schema";
import { createUser } from "../src/users";

const EMAIL = "acct@core.test";
let userId: string;
let providerId: string;

beforeEach(async () => {
  await db.delete(providers);
  await db.delete(users).where(inArray(users.email, [EMAIL]));
  const user = await createUser({ email: EMAIL, password: "x", isAdmin: false });
  userId = user.id;
  const provider = await createProvider({
    name: "Acct Provider",
    baseUrl: "https://acct.test/v1",
    apiKey: "sk-acct",
    budgetRemaining: "10",
    currency: "USD",
    status: "active",
  });
  providerId = provider.id;
});

afterAll(async () => {
  await pool.end();
});

describe("user credit accounting", () => {
  it("grants test budget and records a transaction", async () => {
    await grantTestBudget(userId, "5", "hello");
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(5);

    const txs = await db
      .select()
      .from(creditTransactions)
      .where(eq(creditTransactions.userId, userId));
    expect(txs).toHaveLength(1);
    expect(txs[0].kind).toBe("test_budget");
    expect(txs[0].note).toBe("hello");
  });

  it("reserves only when balance is sufficient", async () => {
    await grantTestBudget(userId, "5");
    const ok = await reserveUserCredit(userId, "3");
    expect(ok).not.toBeNull();
    expect(Number(ok!.creditBalance)).toBe(2);

    const tooBig = await reserveUserCredit(userId, "5");
    expect(tooBig).toBeNull();
  });

  it("settles the difference between held and actual", async () => {
    await grantTestBudget(userId, "5");
    await reserveUserCredit(userId, "3");
    await settleUserCredit(userId, "3", "4");
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(1);
  });

  it("refunds a hold", async () => {
    await grantTestBudget(userId, "5");
    await reserveUserCredit(userId, "3");
    await refundUserCredit(userId, "3");
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(Number(user.creditBalance)).toBe(5);
  });
});

describe("provider budget accounting", () => {
  it("reserves only when budget is sufficient", async () => {
    const ok = await reserveProviderBudget(providerId, "4");
    expect(ok).not.toBeNull();
    expect(Number(ok!.budgetRemaining)).toBe(6);

    const tooBig = await reserveProviderBudget(providerId, "20");
    expect(tooBig).toBeNull();
  });
});