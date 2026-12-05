import { and, asc, eq, sql } from "drizzle-orm";
import { hashPassword } from "./auth";
import { db } from "./db";
import { users } from "./schema";

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}

export async function findUserById(id: string) {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createUser(input: {
  email: string;
  password: string;
  isAdmin?: boolean;
  emailVerified?: boolean;
}) {
  const rows = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash: hashPassword(input.password),
      isAdmin: input.isAdmin ?? false,
      emailVerified: input.emailVerified ?? true,
    })
    .returning();
  return rows[0];
}

export async function listUsersWithStats() {
  return db
    .select({
      id: users.id,
      email: users.email,
      creditBalance: users.creditBalance,
      isAdmin: users.isAdmin,
      status: users.status,
      createdAt: users.createdAt,
      txCount: sql<number>`(select count(*)::int from credit_transactions ct where ct.user_id = ${users.id})`,
    })
    .from(users)
    .orderBy(asc(users.email));
}

export async function setUserStatus(id: string, status: string) {
  const rows = await db
    .update(users)
    .set({ status })
    .where(eq(users.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteUser(id: string) {
  await db.delete(users).where(eq(users.id, id));
}

export async function countActiveAdmins(): Promise<number> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.isAdmin, true), eq(users.status, "active")));
  return rows.length;
}