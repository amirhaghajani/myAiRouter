import { eq } from "drizzle-orm";
import {
  refundProviderBudget,
  refundUserCredit,
  reserveProviderBudget,
  reserveUserCredit,
  settleProviderBudget,
  settleUserCredit,
} from "./accounting";
import { config } from "./config";
import { db } from "./db";
import { saveChatFile } from "./files";
import { listAllProviderModels, listRoutableProviderModels } from "./provider-models";
import { computeSellRates } from "./public-models";
import { requests } from "./schema";
import { getPricingSettings } from "./settings";
import { callImageGeneration } from "./upstream";

export type ImageResult =
  | { kind: "ok"; url: string; revisedPrompt?: string }
  | { kind: "error"; status: number; error: string };

const n = (v: string | number) => Number(v);
const s = (v: number) => v.toFixed(6);

export async function generateImage(
  userId: string,
  clientModelName: string,
  prompt: string,
  size?: string,
): Promise<ImageResult> {
  const [all, settings] = await Promise.all([listAllProviderModels(), getPricingSettings()]);
  const profit = Number(settings.profitPercent);

  const group = all.filter(
    (m) =>
      m.clientModelName.trim() === clientModelName &&
      m.enabled &&
      m.status === "active" &&
      m.providerStatus === "active",
  );
  if (!group.length) return { kind: "error", status: 404, error: "unknown model" };

  const sell = computeSellRates(group, profit);
  const userSellRates = {
    costIn: n(sell.sellIn),
    costCache: n(sell.sellCache),
    costOut: n(sell.sellOut),
  };

  const estimateSell = s(userSellRates.costOut);
  const reserved = await reserveUserCredit(userId, estimateSell);
  if (!reserved) return { kind: "error", status: 402, error: "insufficient credit" };

  let requestId: string;
  try {
    const [row] = await db
      .insert(requests)
      .values({
        userId,
        surface: "api",
        clientModelName,
        status: "pending",
        estimateSell,
        profitPercent: String(profit),
        userCostIn: sell.costIn,
        userCostCache: sell.costCache,
        userCostOut: sell.costOut,
      })
      .returning();
    requestId = row.id;
  } catch (err) {
    await refundUserCredit(userId, estimateSell);
    throw err;
  }

  const routable = await listRoutableProviderModels(clientModelName);
  let lastError = "no provider available";
  let attempted = false;

  for (const provider of routable) {
    const estimateCost = s(n(provider.costOut));
    const providerReserved = await reserveProviderBudget(provider.providerId, estimateCost);
    if (!providerReserved) {
      lastError = "provider budget exhausted";
      continue;
    }
    attempted = true;

    try {
      const data = await callImageGeneration(provider, { model: clientModelName, prompt, size });
      let buffer: Buffer;
      if (data.b64_json) {
        buffer = Buffer.from(data.b64_json, "base64");
      } else if (data.url) {
        const parsedUrl = new URL(data.url);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          throw new Error("provider returned an invalid image URL");
        }
        const imageRes = await fetch(parsedUrl, {
          signal: AbortSignal.timeout(config.UPSTREAM_TIMEOUT_MS),
        });
        if (!imageRes.ok) throw new Error(`image download failed: ${imageRes.status}`);
        buffer = Buffer.from(await imageRes.arrayBuffer());
        if (buffer.length > 25 * 1024 * 1024) throw new Error("generated image too large");
      } else {
        throw new Error("provider returned no image");
      }

      const file = await saveChatFile(userId, "generated.png", buffer);
      const url = `/api/files/${file.id}`;
      const actualCost = n(provider.costOut);
      const actualSell = userSellRates.costOut;

      await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
      await settleProviderBudget(provider.providerId, estimateCost, s(actualCost), requestId);

      await db
        .update(requests)
        .set({
          status: "completed",
          actualSell: s(actualSell),
          actualCost: s(actualCost),
          imageUrl: url,
          responseText: JSON.stringify(data),
          completedAt: new Date(),
        })
        .where(eq(requests.id, requestId));

      return { kind: "ok", url, revisedPrompt: data.revised_prompt };
    } catch (err) {
      await refundProviderBudget(provider.providerId, estimateCost, requestId);
      lastError = (err as Error).message;
      continue;
    }
  }

  await refundUserCredit(userId, estimateSell, requestId, "image generation failed");
  await db
    .update(requests)
    .set({ status: "failed", error: lastError, completedAt: new Date() })
    .where(eq(requests.id, requestId));

  return { kind: "error", status: attempted ? 502 : 503, error: lastError };
}