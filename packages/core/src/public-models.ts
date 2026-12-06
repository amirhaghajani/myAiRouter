import { and, asc, eq } from "drizzle-orm";
import { db } from "./db";
import { listAllProviderModels } from "./provider-models";
import {
  clientModels,
  providerModelMap,
  providerModels,
  providers,
  publicModels,
} from "./schema";
import { getPricingSettings } from "./settings";

export async function listPublicModels() {
  return db.select().from(publicModels).orderBy(asc(publicModels.name));
}

export async function getPublicModel(id: string) {
  const rows = await db
    .select()
    .from(publicModels)
    .where(eq(publicModels.id, id))
    .limit(1);
  return rows[0] ?? null;
}

export async function createPublicModel(name: string) {
  const rows = await db.insert(publicModels).values({ name }).returning();
  return rows[0];
}

export async function updatePublicModel(
  id: string,
  input: { name: string; enabled: boolean },
) {
  const rows = await db
    .update(publicModels)
    .set({ name: input.name, enabled: input.enabled })
    .where(eq(publicModels.id, id))
    .returning();
  return rows[0] ?? null;
}

export async function deletePublicModel(id: string) {
  await db.delete(publicModels).where(eq(publicModels.id, id));
}

export async function mapProviderModel(publicModelId: string, providerModelId: string) {
  await db
    .insert(providerModelMap)
    .values({ publicModelId, providerModelId })
    .onConflictDoNothing();
}

export async function unmapProviderModel(publicModelId: string, providerModelId: string) {
  await db
    .delete(providerModelMap)
    .where(
      and(
        eq(providerModelMap.publicModelId, publicModelId),
        eq(providerModelMap.providerModelId, providerModelId),
      ),
    );
}

export type MappedProviderModel = {
  mapId: string;
  providerModelId: string;
  upstreamModelId: string;
  providerName: string;
  costIn: string;
  costCache: string;
  costOut: string;
  enabled: boolean;
  providerStatus: string;
  status: string;
};

export async function listMappedProviderModels(
  publicModelId: string,
): Promise<MappedProviderModel[]> {
  return db
    .select({
      mapId: providerModelMap.id,
      providerModelId: providerModels.id,
      upstreamModelId: providerModels.upstreamModelId,
      providerName: providers.name,
      costIn: providerModels.costIn,
      costCache: providerModels.costCache,
      costOut: providerModels.costOut,
      enabled: providerModels.enabled,
      providerStatus: providers.status,
      status: providerModels.status,
    })
    .from(providerModelMap)
    .innerJoin(providerModels, eq(providerModelMap.providerModelId, providerModels.id))
    .innerJoin(providers, eq(providerModels.providerId, providers.id))
    .where(eq(providerModelMap.publicModelId, publicModelId))
    .orderBy(asc(providerModels.upstreamModelId), asc(providers.name));
}

export type SellRates = {
  profitPercent: number;
  costIn: string;
  costCache: string;
  costOut: string;
  sellIn: string;
  sellCache: string;
  sellOut: string;
};

export function computeSellRates(
  mapped: Pick<
    MappedProviderModel,
    "costIn" | "costCache" | "costOut" | "enabled" | "providerStatus" | "status"
  >[],
  profitPercent: number,
): SellRates {
  const usable = mapped.filter(
    (m) => m.enabled && m.providerStatus === "active" && m.status === "active",
  );
  const max = (key: "costIn" | "costCache" | "costOut") =>
    usable.reduce((acc, m) => Math.max(acc, Number(m[key])), 0);

  const costIn = max("costIn");
  const costCache = max("costCache");
  const costOut = max("costOut");
  const mult = 1 + profitPercent / 100;

  return {
    profitPercent,
    costIn: costIn.toFixed(6),
    costCache: costCache.toFixed(6),
    costOut: costOut.toFixed(6),
    sellIn: (costIn * mult).toFixed(6),
    sellCache: (costCache * mult).toFixed(6),
    sellOut: (costOut * mult).toFixed(6),
  };
}

export async function getSellRates(publicModelId: string): Promise<SellRates> {
  const [mapped, settings] = await Promise.all([
    listMappedProviderModels(publicModelId),
    getPricingSettings(),
  ]);
  return computeSellRates(mapped, Number(settings.profitPercent));
}

export type PublicModelWithRates = {
  id: string;
  name: string;
  enabled: boolean;
  mapped: MappedProviderModel[];
  rates: SellRates;
};

export async function listPublicModelsWithRates(): Promise<PublicModelWithRates[]> {
  const [models, settings] = await Promise.all([listPublicModels(), getPricingSettings()]);
  const profit = Number(settings.profitPercent);

  return Promise.all(
    models.map(async (m) => {
      const mapped = await listMappedProviderModels(m.id);
      return { id: m.id, name: m.name, enabled: m.enabled, mapped, rates: computeSellRates(mapped, profit) };
    }),
  );
}

export type ClientModel = {
  name: string;
  sellIn: string;
  sellCache: string;
  sellOut: string;
  profitPercent: number;
  capabilities: string;
};

export async function listClientCatalog(): Promise<ClientModel[]> {
  const [models, settings, clientRows] = await Promise.all([
    listAllProviderModels(),
    getPricingSettings(),
    db.select().from(clientModels),
  ]);
  const profit = Number(settings.profitPercent);

  const groups = new Map<string, typeof models>();
  for (const m of models) {
    const name = m.clientModelName.trim();
    if (!name || !m.enabled || m.providerStatus !== "active" || m.status !== "active") continue;
    const list = groups.get(name) ?? [];
    list.push(m);
    groups.set(name, list);
  }

  return [...groups.keys()]
    .map((name) => {
      const c = clientRows.find((row) => row.name === name);
      if (c && !c.enabled) return null;
      const list = groups.get(name) ?? [];
      const rates = computeSellRates(list, profit);
      const supportsText = c ? c.supportsText : true;
      const supportsImageInput = c ? c.supportsImageInput : false;
      const supportsImageGeneration = c ? c.supportsImageGeneration : false;
      const parts: string[] = [];
      if (supportsText) parts.push("text");
      if (supportsImageInput) parts.push("vision");
      if (supportsImageGeneration) parts.push("image-gen");
      const capabilities = parts.join("+") || "text";
      return {
        name,
        sellIn: rates.sellIn,
        sellCache: rates.sellCache,
        sellOut: rates.sellOut,
        profitPercent: profit,
        capabilities,
      };
    })
    .filter((m): m is ClientModel => m !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}