import { and, eq } from "drizzle-orm";
import { generateApiKey, hashApiKey } from "./auth";
import { db } from "./db";
import { apiKeys } from "./schema";

export async function createApiKey(userId: string): Promise<string> {
  const { raw, prefix, hash } = generateApiKey();
  await db.insert(apiKeys).values({ userId, keyPrefix: prefix, keyHash: hash });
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