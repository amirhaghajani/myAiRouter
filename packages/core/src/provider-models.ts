import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "./db";
import { clientModels, providerModelCostHistory, providerModels, providers } from "./schema";

export type ProviderModelInput = {
  upstreamModelId: string;
  clientModelName?: string;
  costIn: string;
  costCache: string;
  costOut: string;
  priority: number;
  supportsText?: boolean;
  supportsImage?: boolean;
  enabled: boolean;
  status: string;
};

export async function listProviderModels(providerId: string) {
  return db
    .select()
    .from(providerModels)
    .where(eq(providerModels.providerId, providerId))
    .orderBy(asc(providerModels.priority), asc(providerModels.upstreamModelId));
}

export async function getProviderModel(id: string) {
  const rows = await db
    .select()
    .from(providerModels)
    .where(eq(providerModels.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export type ProviderModelWithProvider = {
  id: string;
  providerId: string;
  providerName: string;
  upstreamModelId: string;
  clientModelName: string;
  costIn: string;
  costCache: string;
  costOut: string;
  priority: number;
  supportsText: boolean;
  supportsImageInput: boolean;
  supportsImageGeneration: boolean;
  enabled: boolean;
  status: string;
  providerStatus: string;
};

export async function listAllProviderModels(): Promise<ProviderModelWithProvider[]> {
  return db
    .select({
      id: providerModels.id,
      providerId: providerModels.providerId,
      providerName: providers.name,
      upstreamModelId: providerModels.upstreamModelId,
      clientModelName: providerModels.clientModelName,
      costIn: providerModels.costIn,
      costCache: providerModels.costCache,
      costOut: providerModels.costOut,
      priority: providerModels.priority,
      supportsText: sql<boolean>`coalesce(${clientModels.supportsText}, false)`,
      supportsImageInput: sql<boolean>`coalesce(${clientModels.supportsImageInput}, false)`,
      supportsImageGeneration: sql<boolean>`coalesce(${clientModels.supportsImageGeneration}, false)`,
      enabled: providerModels.enabled,
      status: providerModels.status,
      providerStatus: providers.status,
    })
    .from(providerModels)
    .innerJoin(providers, eq(providerModels.providerId, providers.id))
    .leftJoin(clientModels, eq(clientModels.name, providerModels.clientModelName))
    .orderBy(
      asc(providerModels.clientModelName),
      asc(providerModels.upstreamModelId),
      asc(providers.name),
    );
}

export async function createProviderModel(providerId: string, input: ProviderModelInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(providerModels)
      .values({
        providerId,
        upstreamModelId: input.upstreamModelId,
        clientModelName: input.clientModelName ?? "",
        costIn: input.costIn,
        costCache: input.costCache,
        costOut: input.costOut,
        priority: input.priority,
        supportsText: input.supportsText ?? true,
        supportsImage: input.supportsImage ?? false,
        enabled: input.enabled,
        status: input.status,
      })
      .returning();

    await tx.insert(providerModelCostHistory).values({
      providerModelId: row.id,
      costIn: input.costIn,
      costCache: input.costCache,
      costOut: input.costOut,
    });

    return row;
  });
}

export async function updateProviderModel(id: string, input: ProviderModelInput) {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(providerModels)
      .set({
        upstreamModelId: input.upstreamModelId,
        clientModelName: input.clientModelName ?? "",
        costIn: input.costIn,
        costCache: input.costCache,
        costOut: input.costOut,
        priority: input.priority,
        supportsText: input.supportsText ?? true,
        supportsImage: input.supportsImage ?? false,
        enabled: input.enabled,
        status: input.status,
      })
      .where(eq(providerModels.id, id))
      .returning();

    if (!row) return null;

    await tx.insert(providerModelCostHistory).values({
      providerModelId: row.id,
      costIn: input.costIn,
      costCache: input.costCache,
      costOut: input.costOut,
    });

    return row;
  });
}

export async function deleteProviderModel(id: string) {
  await db.delete(providerModels).where(eq(providerModels.id, id));
}

export type RoutableProviderModel = {
  id: string;
  providerId: string;
  providerName: string;
  baseUrl: string;
  apiKeyEnc: string;
  budgetRemaining: string;
  upstreamModelId: string;
  costIn: string;
  costCache: string;
  costOut: string;
  priority: number;
};

export async function listRoutableProviderModels(
  clientModelName: string,
): Promise<RoutableProviderModel[]> {
  return db
    .select({
      id: providerModels.id,
      providerId: providers.id,
      providerName: providers.name,
      baseUrl: providers.baseUrl,
      apiKeyEnc: providers.apiKeyEnc,
      budgetRemaining: providers.budgetRemaining,
      upstreamModelId: providerModels.upstreamModelId,
      costIn: providerModels.costIn,
      costCache: providerModels.costCache,
      costOut: providerModels.costOut,
      priority: providerModels.priority,
    })
    .from(providerModels)
    .innerJoin(providers, eq(providerModels.providerId, providers.id))
    .where(
      and(
        eq(providerModels.clientModelName, clientModelName),
        eq(providerModels.enabled, true),
        eq(providerModels.status, "active"),
        eq(providers.status, "active"),
      ),
    )
    .orderBy(asc(providerModels.priority), asc(providerModels.id));
}

export async function upsertClientModel(
  name: string,
  supportsText: boolean,
  supportsImageInput: boolean,
  supportsImageGeneration: boolean,
) {
  await db
    .insert(clientModels)
    .values({ name, supportsText, supportsImageInput, supportsImageGeneration })
    .onConflictDoUpdate({
      target: clientModels.name,
      set: { supportsText, supportsImageInput, supportsImageGeneration },
    });
}