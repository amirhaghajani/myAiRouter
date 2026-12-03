import { and, desc, eq } from "drizzle-orm";
import { generateApiKey, hashApiKey } from "./auth";
import { db } from "./db";
import { apiKeys } from "./schema";

export async function createApiKey(userId: string, name = ""): Promise<string> {
  const { raw, prefix, hash } = generateApiKey();
  await db
    .insert(apiKeys)
    .values({ userId, keyPrefix: prefix, keyHash: hash, name });
  return raw;
}

export async function countActiveKeys(userId: string): Promise<number> {
  const rows = await db
    .select({ id: apiKeys.id })
    .from(apiKeys)
    .where(and(eq(apiKeys.userId, userId), eq(apiKeys.revoked, false)));
  return rows.length;
}

export async function findUserByApiKey(raw: string) {
  const hash = hashApiKey(raw);
  const rows = await db
    .select({ key: apiKeys })
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, hash), eq(apiKeys.revoked, false)))
    .limit(1);
  return rows[0]?.key ?? null;
}

export async function listApiKeys(userId: string) {
  return db
    .select({
      id: apiKeys.id,
      keyPrefix: apiKeys.keyPrefix,
      name: apiKeys.name,
      revoked: apiKeys.revoked,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.userId, userId))
    .orderBy(desc(apiKeys.createdAt));
}

export async function revokeApiKey(userId: string, id: string) {
  await db
    .update(apiKeys)
    .set({ revoked: true })
    .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, userId)));
}