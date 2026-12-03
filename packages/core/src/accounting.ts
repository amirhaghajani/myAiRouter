import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import {
  creditTransactions,
  providerTransactions,
  providers,
  users,
} from "./schema";

const n = (value: string | number) => Number(value);
const s = (value: number) => value.toFixed(6);

export async function grantTestBudget(userId: string, amount: string, note?: string) {
  const value = n(amount);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ creditBalance: sql`${users.creditBalance} + ${s(value)}` })
      .where(eq(users.id, userId))
      .returning();
    if (!user) return null;

    await tx.insert(creditTransactions).values({
      userId,
      kind: "test_budget",
      amount: s(value),
      balanceAfter: user.creditBalance,
      note: note ?? null,
    });
    return user;
  });
}

export async function listCreditTransactions(userId: string) {
  return db
    .select()
    .from(creditTransactions)
    .where(eq(creditTransactions.userId, userId))
    .orderBy(desc(creditTransactions.createdAt));
}

export async function getWalletSummary(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const txs = await listCreditTransactions(userId);
  const visible = txs.filter((t) => t.kind === "topup" || t.kind === "test_budget");
  const totalGranted = visible.reduce((acc, t) => acc + n(t.amount), 0);
  return {
    balance: user?.creditBalance ?? "0",
    totalGranted: s(totalGranted),
    totalSpent: "0",
    transactions: visible,
  };
}

export type AdminCreditTransaction = {
  id: string;
  userEmail: string;
  kind: string;
  amount: string;
  balanceAfter: string;
  note: string | null;
  createdAt: Date;
};

export async function listAllCreditTransactions(): Promise<AdminCreditTransaction[]> {
  return db
    .select({
      id: creditTransactions.id,
      userEmail: users.email,
      kind: creditTransactions.kind,
      amount: creditTransactions.amount,
      balanceAfter: creditTransactions.balanceAfter,
      note: creditTransactions.note,
      createdAt: creditTransactions.createdAt,
    })
    .from(creditTransactions)
    .innerJoin(users, eq(creditTransactions.userId, users.id))
    .orderBy(desc(creditTransactions.createdAt));
}

export async function reserveUserCredit(userId: string, amount: string) {
  const value = n(amount);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ creditBalance: sql`${users.creditBalance} - ${s(value)}` })
      .where(and(eq(users.id, userId), sql`${users.creditBalance} >= ${s(value)}`))
      .returning();
    if (!user) return null;

    await tx.insert(creditTransactions).values({
      userId,
      kind: "reserve",
      amount: s(-value),
      balanceAfter: user.creditBalance,
    });
    return user;
  });
}

export async function settleUserCredit(
  userId: string,
  heldAmount: string,
  actualAmount: string,
  requestId?: string,
  note?: string,
) {
  const delta = n(actualAmount) - n(heldAmount);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ creditBalance: sql`${users.creditBalance} - ${s(delta)}` })
      .where(eq(users.id, userId))
      .returning();
    if (!user) return null;

    await tx.insert(creditTransactions).values({
      userId,
      kind: "settle",
      amount: s(-delta),
      balanceAfter: user.creditBalance,
      requestId: requestId ?? null,
      note: note ?? null,
    });
    return user;
  });
}

export async function refundUserCredit(
  userId: string,
  amount: string,
  requestId?: string,
  note?: string,
) {
  const value = n(amount);
  return db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ creditBalance: sql`${users.creditBalance} + ${s(value)}` })
      .where(eq(users.id, userId))
      .returning();
    if (!user) return null;

    await tx.insert(creditTransactions).values({
      userId,
      kind: "refund",
      amount: s(value),
      balanceAfter: user.creditBalance,
      requestId: requestId ?? null,
      note: note ?? null,
    });
    return user;
  });
}

export async function reserveProviderBudget(providerId: string, amount: string) {
  const value = n(amount);
  return db.transaction(async (tx) => {
    const [provider] = await tx
      .update(providers)
      .set({ budgetRemaining: sql`${providers.budgetRemaining} - ${s(value)}` })
      .where(
        and(
          eq(providers.id, providerId),
          sql`${providers.budgetRemaining} >= ${s(value)}`,
        ),
      )
      .returning();
    if (!provider) return null;

    await tx.insert(providerTransactions).values({
      providerId,
      kind: "reserve",
      amount: s(-value),
      balanceAfter: provider.budgetRemaining,
    });
    return provider;
  });
}

export async function settleProviderBudget(
  providerId: string,
  heldAmount: string,
  actualAmount: string,
  requestId?: string,
) {
  const delta = n(actualAmount) - n(heldAmount);
  return db.transaction(async (tx) => {
    const [provider] = await tx
      .update(providers)
      .set({ budgetRemaining: sql`${providers.budgetRemaining} - ${s(delta)}` })
      .where(eq(providers.id, providerId))
      .returning();
    if (!provider) return null;

    await tx.insert(providerTransactions).values({
      providerId,
      kind: "settle",
      amount: s(-delta),
      balanceAfter: provider.budgetRemaining,
      requestId: requestId ?? null,
    });
    return provider;
  });
}

export async function refundProviderBudget(
  providerId: string,
  amount: string,
  requestId?: string,
) {
  const value = n(amount);
  return db.transaction(async (tx) => {
    const [provider] = await tx
      .update(providers)
      .set({ budgetRemaining: sql`${providers.budgetRemaining} + ${s(value)}` })
      .where(eq(providers.id, providerId))
      .returning();
    if (!provider) return null;

    await tx.insert(providerTransactions).values({
      providerId,
      kind: "refund",
      amount: s(value),
      balanceAfter: provider.budgetRemaining,
      requestId: requestId ?? null,
    });
    return provider;
  });
}