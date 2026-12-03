import { randomBytes } from "node:crypto";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "./db";
import { bankAccounts, creditTransactions, paymentRequests, users } from "./schema";

function referenceCode(): string {
  return `AIR-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function listBankAccounts() {
  return db.select().from(bankAccounts).orderBy(bankAccounts.bankName);
}

export async function createBankAccount(input: {
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban?: string;
  swift?: string;
  currency: string;
  paymentMethod: string;
  description?: string;
  enabled: boolean;
}) {
  const [row] = await db.insert(bankAccounts).values(input).returning();
  return row;
}

export async function updateBankAccount(
  id: string,
  input: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    iban?: string;
    swift?: string;
    currency: string;
    enabled: boolean;
  },
) {
  const [row] = await db.update(bankAccounts).set(input).where(eq(bankAccounts.id, id)).returning();
  return row ?? null;
}

export async function deleteBankAccount(id: string) {
  await db.delete(bankAccounts).where(eq(bankAccounts.id, id));
}

export type PaymentRequestRow = {
  id: string;
  userEmail: string;
  amount: string;
  currency: string;
  referenceCode: string;
  status: string;
  paidAt: Date | null;
  creditedAmount: string | null;
  note: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
};

export async function listPaymentRequests(status?: string): Promise<PaymentRequestRow[]> {
  const base = db
    .select({
      id: paymentRequests.id,
      userEmail: users.email,
      amount: paymentRequests.amount,
      currency: paymentRequests.currency,
      referenceCode: paymentRequests.referenceCode,
      status: paymentRequests.status,
      paidAt: paymentRequests.paidAt,
      creditedAmount: paymentRequests.creditedAmount,
      note: paymentRequests.note,
      createdAt: paymentRequests.createdAt,
      reviewedAt: paymentRequests.reviewedAt,
    })
    .from(paymentRequests)
    .innerJoin(users, eq(paymentRequests.userId, users.id));
  if (status) return base.where(eq(paymentRequests.status, status)).orderBy(desc(paymentRequests.createdAt));
  return base.orderBy(desc(paymentRequests.createdAt));
}

export async function listUserPaymentRequests(userId: string) {
  return db
    .select()
    .from(paymentRequests)
    .where(eq(paymentRequests.userId, userId))
    .orderBy(desc(paymentRequests.createdAt));
}

export async function createPaymentRequest(
  userId: string,
  amount: string,
  currency: string,
  bankAccountId?: string,
) {
  const [row] = await db
    .insert(paymentRequests)
    .values({ userId, amount, currency, bankAccountId: bankAccountId ?? null, referenceCode: referenceCode() })
    .returning();
  return row;
}

export async function claimPaymentRequest(userId: string, id: string, paidAt: Date) {
  const rows = await db
    .update(paymentRequests)
    .set({ paidAt })
    .where(
      and(
        eq(paymentRequests.id, id),
        eq(paymentRequests.userId, userId),
        eq(paymentRequests.status, "pending"),
        isNull(paymentRequests.paidAt),
      ),
    )
    .returning();
  return rows[0] ?? null;
}

export async function approvePaymentRequest(
  id: string,
  creditedAmount: string,
  note?: string,
) {
  const value = Number(creditedAmount);
  return db.transaction(async (tx) => {
    const [request] = await tx
      .update(paymentRequests)
      .set({
        status: "approved",
        creditedAmount: creditedAmount,
        note: note ?? null,
        reviewedAt: new Date(),
      })
      .where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "pending")))
      .returning();
    if (!request) return null;

    const [user] = await tx
      .update(users)
      .set({ creditBalance: sql`${users.creditBalance} + ${creditedAmount}` })
      .where(eq(users.id, request.userId))
      .returning();

    await tx.insert(creditTransactions).values({
      userId: request.userId,
      kind: "topup",
      amount: creditedAmount,
      balanceAfter: user.creditBalance,
      note: note ?? "bank transfer",
    });

    return request;
  });
}

export async function rejectPaymentRequest(id: string, note?: string) {
  const rows = await db
    .update(paymentRequests)
    .set({ status: "rejected", note: note ?? null, reviewedAt: new Date() })
    .where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "pending")))
    .returning();
  return rows[0] ?? null;
}