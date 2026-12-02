import { eq } from "drizzle-orm";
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
}) {
  const rows = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash: hashPassword(input.password),
      isAdmin: input.isAdmin ?? false,
    })
    .returning();
  return rows[0];
}