import { eq } from "drizzle-orm";
import { encryptSecret } from "./crypto";
import { db } from "./db";
import { providers } from "./schema";

export type ProviderInput = {
  name: string;
  baseUrl: string;
  apiKey: string;
  budgetRemaining: string;
  currency: string;
  status: string;
};

export async function listProviders() {
  return db.select().from(providers).orderBy(providers.name);
}

export async function getProvider(id: string) {
  const rows = await db.select().from(providers).where(eq(providers.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function createProvider(input: ProviderInput) {
  const rows = await db
    .insert(providers)
    .values({
      name: input.name,
      baseUrl: input.baseUrl,
      apiKeyEnc: encryptSecret(input.apiKey),
      budgetRemaining: input.budgetRemaining,
      currency: input.currency,
      status: input.status,
    })
    .returning();
  return rows[0];
}

export async function updateProvider(
  id: string,
  input: Omit<ProviderInput, "apiKey"> & { apiKey?: string },
) {
  const existing = await getProvider(id);
  if (!existing) return null;

  const rows = await db
    .update(providers)
    .set({
      name: input.name,
      baseUrl: input.baseUrl,
      apiKeyEnc: input.apiKey ? encryptSecret(input.apiKey) : existing.apiKeyEnc,
      budgetRemaining: input.budgetRemaining,
      currency: input.currency,
      status: input.status,
    })
    .where(eq(providers.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deleteProvider(id: string) {
  await db.delete(providers).where(eq(providers.id, id));
}