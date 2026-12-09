import { and, desc, eq, lt } from "drizzle-orm";
import {
  refundProviderBudget,
  refundUserCredit,
  reserveProviderBudget,
  reserveUserCredit,
  settleProviderBudget,
  settleUserCredit,
} from "./accounting";
import { db } from "./db";
import { computeCost } from "./pricing";
import {
  listAllProviderModels,
  listRoutableProviderModels,
} from "./provider-models";
import { computeSellRates } from "./public-models";
import { apiKeys, providerModels, providers, requests, users } from "./schema";
import { getPricingSettings } from "./settings";
import { config } from "./config";
import { detectLanguage, formatSearchContext, shouldSearch, webSearch, webSearchTool } from "./search";
import type { CompletionRequest } from "./upstream";
import { callUpstream, openUpstreamStream, parseUsage } from "./upstream";

export type CompletionResult =
  | { kind: "replay"; status: number; body: unknown }
  | { kind: "pending" }
  | { kind: "ok"; status: number; body: unknown }
  | { kind: "error"; status: number; error: string };

const n = (value: string | number) => Number(value);
const s = (value: number) => value.toFixed(6);

export function estimatePromptTokens(
  messages: CompletionRequest["messages"],
): number {
  let chars = 0;
  for (const message of messages) {
    chars += message.role.length + 4;
    if (typeof message.content === "string") {
      chars += message.content.length;
    } else if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part.type === "text") chars += part.text.length;
        else chars += 4000; // conservative vision allowance; roughly 1000 tokens
      }
    }
    if (message.tool_calls) chars += JSON.stringify(message.tool_calls).length;
    if (message.tool_call_id) chars += message.tool_call_id.length;
  }
  return Math.max(1, Math.ceil(chars / 4));
}

export function sumUsage(
  a: { promptTokens: number; completionTokens: number; cachedTokens: number },
  b: { promptTokens: number; completionTokens: number; cachedTokens: number },
) {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    cachedTokens: a.cachedTokens + b.cachedTokens,
  };
}

type ToolRound = {
  messages: CompletionRequest["messages"];
  citations: string | null;
  json: unknown;
  estimateCost: string;
  usage: { promptTokens: number; completionTokens: number; cachedTokens: number };
  providerSentAt: Date;
  providerReceivedAt: Date;
};

function estimateCallCost(
  provider: Awaited<ReturnType<typeof listRoutableProviderModels>>[number],
  messages: CompletionRequest["messages"],
  body: CompletionRequest,
): string {
  return s(
    computeCost(
      {
        promptTokens: estimatePromptTokens(messages),
        completionTokens: Math.max(1, Number(body.max_tokens ?? 256)),
        cachedTokens: 0,
      },
      {
        costIn: n(provider.costIn),
        costCache: n(provider.costCache),
        costOut: n(provider.costOut),
      },
    ).cost,
  );
}

export async function runToolRound(
  provider: Awaited<ReturnType<typeof listRoutableProviderModels>>[number],
  body: CompletionRequest,
  messages: CompletionRequest["messages"],
  signal?: AbortSignal,
): Promise<ToolRound> {
  const providerSentAt = new Date();
  const estimates: string[] = [];

  const reserveCall = async (callMessages: CompletionRequest["messages"]) => {
    const estimateCost = estimateCallCost(provider, callMessages, body);
    const reserved = await reserveProviderBudget(provider.providerId, estimateCost);
    if (!reserved) throw new Error("provider budget exhausted");
    estimates.push(estimateCost);
    return estimateCost;
  };

  try {
    const firstEstimate = await reserveCall(messages);
    const first = await callUpstream(
      provider,
      {
        ...body,
        messages,
        tools: [webSearchTool],
        tool_choice: "auto",
      },
      signal,
    );
    const firstUsage = parseUsage(first);

    const toolCalls =
      (
        first as {
          choices?: {
            message?: {
              tool_calls?: {
                id: string;
                function: { name: string; arguments: string };
              }[];
            };
          }[];
        }
      ).choices?.[0]?.message?.tool_calls ?? [];

    if (!toolCalls.length) {
      return {
        messages,
        citations: null,
        json: first,
        estimateCost: firstEstimate,
        usage: firstUsage,
        providerSentAt,
        providerReceivedAt: new Date(),
      };
    }

    const supportedCalls = toolCalls.filter((c) => c.function.name === "web_search");
    const toolMessages: {
      role: string;
      tool_call_id: string;
      content: string;
    }[] = [];
    const citations: { title: string; url: string }[] = [];
    const allResults: { title: string; url: string; content: string }[] = [];
    const resultsByQuery = new Map<string, Awaited<ReturnType<typeof webSearch>>>();

    for (const searchCall of toolCalls) {
      if (searchCall.function.name !== "web_search") {
        toolMessages.push({
          role: "tool",
          tool_call_id: searchCall.id,
          content: JSON.stringify({ error: "unsupported tool" }),
        });
        continue;
      }

      let query = "";
      try {
        const parsed = JSON.parse(searchCall.function.arguments || "{}") as {
          query?: unknown;
        };
        query = typeof parsed.query === "string" ? parsed.query.trim().slice(0, 500) : "";
      } catch {
        query = "";
      }

      if (!query) {
        toolMessages.push({
          role: "tool",
          tool_call_id: searchCall.id,
          content: JSON.stringify({ error: "invalid web_search query" }),
        });
        continue;
      }

      const cacheKey = query.toLowerCase().replace(/\s+/g, " ");
      let results = resultsByQuery.get(cacheKey);
      if (!results) {
        results = await webSearch(query, {
          timeRange: shouldSearch(query) ? "day" : undefined,
          categories: /news|خبر|اخبار/.test(query) ? "news" : undefined,
          language: detectLanguage(query),
        });
        resultsByQuery.set(cacheKey, results);
      }
      if (config.DEBUG_LLM_LOGS) {
        console.log("[search] query:", query, "results:", results.length);
      }
      allResults.push(...results);
      citations.push(...results.map((r) => ({ title: r.title, url: r.url })));
      toolMessages.push({
        role: "tool",
        tool_call_id: searchCall.id,
        content: JSON.stringify(results),
      });
    }

    void supportedCalls;
    const finalMessages = [
      ...messages,
      { role: "assistant", content: null, tool_calls: toolCalls },
      ...toolMessages,
      {
        role: "system",
        content: `Live web results (use these to answer the user's question now; cite the sources):\n${formatSearchContext(allResults)}`,
      },
    ];

    const secondEstimate = await reserveCall(finalMessages);
    const json = await callUpstream(provider, { ...body, messages: finalMessages }, signal);
    const totalEstimate = s(n(firstEstimate) + n(secondEstimate));

    return {
      messages: finalMessages,
      citations: JSON.stringify(citations),
      json,
      estimateCost: totalEstimate,
      usage: sumUsage(firstUsage, parseUsage(json)),
      providerSentAt,
      providerReceivedAt: new Date(),
    };
  } catch (err) {
    for (const estimate of estimates) {
      await refundProviderBudget(provider.providerId, estimate);
    }
    throw err;
  }
}

export async function handleCompletion(
  userId: string,
  body: CompletionRequest,
  idempotencyKey: string | null,
  surface: string,
  apiKeyId?: string | null,
  signal?: AbortSignal,
): Promise<CompletionResult> {
  const clientModelName = body.model.trim();

  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(requests)
      .where(and(eq(requests.userId, userId), eq(requests.idempotencyKey, idempotencyKey)))
      .limit(1);
    if (existing) {
      if (existing.status === "completed") {
        return { kind: "replay", status: 200, body: JSON.parse(existing.responseText ?? "null") };
      }
      if (existing.status === "pending") return { kind: "pending" };
      return { kind: "error", status: 502, error: existing.error ?? "upstream failed" };
    }
  }

  const [all, settings] = await Promise.all([listAllProviderModels(), getPricingSettings()]);
  const profit = Number(settings.profitPercent);

  const group = all.filter(
    (m) =>
      m.clientModelName.trim() === clientModelName &&
      m.enabled &&
      m.status === "active" &&
      m.providerStatus === "active",
  );
  if (group.length === 0) {
    return { kind: "error", status: 404, error: "unknown model" };
  }

  let messages = body.messages;
  messages = [
    {
      role: "system",
      content:
        "Always answer in the same language as the user's message. If the user writes in Persian, answer in Persian. Do not switch languages.",
    },
    ...messages,
  ];
  let searchCitations: string | null = null;

  const sell = computeSellRates(group, profit);
  const userCostRates = {
    costIn: n(sell.costIn),
    costCache: n(sell.costCache),
    costOut: n(sell.costOut),
  };
  const userSellRates = {
    costIn: n(sell.sellIn),
    costCache: n(sell.sellCache),
    costOut: n(sell.sellOut),
  };

  const toolCallFactor = config.SEARXNG_URL ? 2 : 1;
  const estimateUsage = {
    promptTokens: estimatePromptTokens(messages) * toolCallFactor,
    completionTokens: Math.max(1, Number(body.max_tokens ?? 256)) * toolCallFactor,
    cachedTokens: 0,
  };
  const estimateSell = s(computeCost(estimateUsage, userSellRates).cost);

  const reserved = await reserveUserCredit(userId, estimateSell);
  if (!reserved) {
    return { kind: "error", status: 402, error: "insufficient credit" };
  }

  let requestId: string;
  try {
    const [row] = await db
      .insert(requests)
      .values({
        userId,
        apiKeyId: apiKeyId ?? null,
        idempotencyKey: idempotencyKey ?? null,
        surface,
        clientModelName,
        status: "pending",
        citations: searchCitations,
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

    if (idempotencyKey) {
      const [existing] = await db
        .select()
        .from(requests)
        .where(and(eq(requests.userId, userId), eq(requests.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (existing?.status === "completed") {
        return { kind: "replay", status: 200, body: JSON.parse(existing.responseText ?? "null") };
      }
      if (existing?.status === "pending") return { kind: "pending" };
    }
    throw err;
  }

  const routable = await listRoutableProviderModels(clientModelName);
  let lastError = "no provider available";
  let attempted = false;

  if (config.SEARXNG_URL && routable.length) {
    const provider = routable[0];
    try {
      const tool = await runToolRound(provider, body, messages, signal);
      const usage = tool.usage;
      const actualCost = computeCost(usage, {
        costIn: n(provider.costIn),
        costCache: n(provider.costCache),
        costOut: n(provider.costOut),
      }).cost;
      const actualSell = computeCost(usage, userSellRates).cost;

      await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
      await settleProviderBudget(provider.providerId, tool.estimateCost, s(actualCost), requestId);

      const responseBody = { ...(tool.json as Record<string, unknown>), model: clientModelName };
      const responseText = JSON.stringify(responseBody);
      await db
        .update(requests)
        .set({
          status: "completed",
          providerModelId: provider.id,
          providerId: provider.providerId,
          actualSell: s(actualSell),
          actualCost: s(actualCost),
          citations: tool.citations,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          cachedTokens: usage.cachedTokens,
          providerCostIn: provider.costIn,
          providerCostCache: provider.costCache,
          providerCostOut: provider.costOut,
          providerSentAt: tool.providerSentAt,
          providerReceivedAt: tool.providerReceivedAt,
          userSentAt: new Date(),
          responseText,
          completedAt: new Date(),
        })
        .where(eq(requests.id, requestId));

      return { kind: "ok", status: 200, body: responseBody };
    } catch (err) {
      lastError = (err as Error).message;
    }
  }

  for (const provider of routable) {
    const providerRates = {
      costIn: n(provider.costIn),
      costCache: n(provider.costCache),
      costOut: n(provider.costOut),
    };
    const estimateCost = s(computeCost(estimateUsage, providerRates).cost);

    const providerReserved = await reserveProviderBudget(provider.providerId, estimateCost);
    if (!providerReserved) {
      lastError = "provider budget exhausted";
      continue;
    }
    attempted = true;
    const providerSentAt = new Date();
    await db
      .update(requests)
      .set({
        providerSentAt,
        providerModelId: provider.id,
        providerId: provider.providerId,
        providerCostIn: provider.costIn,
        providerCostCache: provider.costCache,
        providerCostOut: provider.costOut,
      })
      .where(eq(requests.id, requestId));

    try {
      const json = await callUpstream(provider, { ...body, messages }, signal);
      const providerReceivedAt = new Date();
      const usage = parseUsage(json);
      const actualCost = computeCost(usage, providerRates).cost;
      const actualSell = computeCost(usage, userSellRates).cost;

      await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
      await settleProviderBudget(provider.providerId, estimateCost, s(actualCost), requestId);

      const responseBody = { ...(json as Record<string, unknown>), model: clientModelName };
      const responseText = JSON.stringify(responseBody);
      await db
        .update(requests)
        .set({
          status: "completed",
          providerModelId: provider.id,
          actualSell: s(actualSell),
          actualCost: s(actualCost),
          providerCostIn: provider.costIn,
          providerCostCache: provider.costCache,
          providerCostOut: provider.costOut,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          cachedTokens: usage.cachedTokens,
          responseText,
          providerReceivedAt,
          userSentAt: new Date(),
          completedAt: new Date(),
        })
        .where(eq(requests.id, requestId));

      return { kind: "ok", status: 200, body: responseBody };
    } catch (err) {
      await refundProviderBudget(provider.providerId, estimateCost, requestId);
      lastError = (err as Error).message;
      continue;
    }
  }

  await refundUserCredit(userId, estimateSell, requestId, "all providers failed");
  await db
    .update(requests)
    .set({ status: "failed", error: lastError, completedAt: new Date() })
    .where(eq(requests.id, requestId));

  return { kind: "error", status: attempted ? 502 : 503, error: lastError };
}

export type UserRequestSummary = {
  id: string;
  clientModelName: string;
  status: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  actualSell: string;
  apiKeyName: string | null;
  createdAt: Date;
};

export async function listUserRequests(userId: string): Promise<UserRequestSummary[]> {
  return db
    .select({
      id: requests.id,
      clientModelName: requests.clientModelName,
      status: requests.status,
      promptTokens: requests.promptTokens,
      completionTokens: requests.completionTokens,
      cachedTokens: requests.cachedTokens,
      actualSell: requests.actualSell,
      apiKeyName: apiKeys.name,
      createdAt: requests.createdAt,
    })
    .from(requests)
    .leftJoin(apiKeys, eq(requests.apiKeyId, apiKeys.id))
    .where(eq(requests.userId, userId))
    .orderBy(desc(requests.createdAt));
}

export type UsageStat = { label: string; value: number; requests: number };
export type UsageStats = {
  period: string;
  totalSpent: number;
  totalRequests: number;
  byModel: UsageStat[];
  byKey: UsageStat[];
  bySurface: UsageStat[];
};

export async function getUserUsageStats(
  userId: string,
  period: string,
): Promise<UsageStats> {
  const days = period === "week" ? 7 : period === "year" ? 365 : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = (await listUserRequests(userId)).filter(
    (r) => r.createdAt >= since && r.status === "completed",
  );

  const aggregate = (key: (r: (typeof rows)[number]) => string): UsageStat[] => {
    const map = new Map<string, UsageStat>();
    for (const r of rows) {
      const label = String(key(r) || "—");
      const current = map.get(label) ?? { label, value: 0, requests: 0 };
      current.value += Number(r.actualSell);
      current.requests += 1;
      map.set(label, current);
    }
    return [...map.values()].sort((a, b) => b.value - a.value);
  };

  return {
    period,
    totalSpent: rows.reduce((acc, r) => acc + Number(r.actualSell), 0),
    totalRequests: rows.length,
    byModel: aggregate((r) => r.clientModelName),
    byKey: aggregate((r) => r.apiKeyName || "گفتگو"),
    bySurface: aggregate((r) => (r.apiKeyName ? "API" : "گفتگو")),
  };
}

export type AdminRequestRow = {
  id: string;
  userEmail: string | null;
  clientModelName: string;
  upstreamModelId: string | null;
  providerName: string | null;
  surface: string;
  apiKeyName: string | null;
  status: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  actualSell: string;
  actualCost: string;
  createdAt: Date;
  providerSentAt: Date | null;
  providerReceivedAt: Date | null;
  userSentAt: Date | null;
};

export async function listAllRequestsWithDetails(): Promise<AdminRequestRow[]> {
  return db
    .select({
      id: requests.id,
      userEmail: users.email,
      clientModelName: requests.clientModelName,
      upstreamModelId: providerModels.upstreamModelId,
      providerName: providers.name,
      surface: requests.surface,
      apiKeyName: apiKeys.name,
      status: requests.status,
      promptTokens: requests.promptTokens,
      completionTokens: requests.completionTokens,
      cachedTokens: requests.cachedTokens,
      actualSell: requests.actualSell,
      actualCost: requests.actualCost,
      createdAt: requests.createdAt,
      providerSentAt: requests.providerSentAt,
      providerReceivedAt: requests.providerReceivedAt,
      userSentAt: requests.userSentAt,
    })
    .from(requests)
    .leftJoin(users, eq(requests.userId, users.id))
    .leftJoin(providerModels, eq(requests.providerModelId, providerModels.id))
    .leftJoin(providers, eq(providerModels.providerId, providers.id))
    .leftJoin(apiKeys, eq(requests.apiKeyId, apiKeys.id))
    .orderBy(desc(requests.createdAt));
}

export async function recoverStalePendingRequests(
  maxAgeMs = 10 * 60 * 1000,
): Promise<number> {
  const cutoff = new Date(Date.now() - maxAgeMs);
  const stale = await db
    .select()
    .from(requests)
    .where(and(eq(requests.status, "pending"), lt(requests.createdAt, cutoff)));

  let recovered = 0;
  for (const row of stale) {
    await refundUserCredit(row.userId, row.estimateSell, row.id, "stale pending recovered");
    if (row.providerId) {
      await refundProviderBudget(row.providerId, row.estimateCost, row.id);
    }
    await db
      .update(requests)
      .set({ status: "failed", error: "stale pending recovered", completedAt: new Date() })
      .where(eq(requests.id, row.id));
    recovered++;
  }
  return recovered;
}

const SSE_HEADERS: Record<string, string> = {
  "content-type": "text/event-stream",
  "cache-control": "no-cache",
  connection: "keep-alive",
};

export type StreamSink = {
  write(chunk: string): boolean;
  end(chunk?: string): void;
  writeHead(status: number, headers: Record<string, string>): void;
  destroyed: boolean;
};

export type StreamResult =
  | { kind: "replay" }
  | { kind: "pending" }
  | { kind: "started" }
  | { kind: "error"; status: number; error: string };

export async function handleStreamingCompletion(
  userId: string,
  body: CompletionRequest,
  idempotencyKey: string | null,
  surface: string,
  apiKeyId: string | null,
  sink: StreamSink,
  onComplete?: (requestId: string) => Promise<void>,
  signal?: AbortSignal,
): Promise<StreamResult> {
  const clientModelName = body.model.trim();

  if (idempotencyKey) {
    const [existing] = await db
      .select()
      .from(requests)
      .where(and(eq(requests.userId, userId), eq(requests.idempotencyKey, idempotencyKey)))
      .limit(1);
    if (existing) {
      if (existing.status === "completed") {
        sink.writeHead(200, SSE_HEADERS);
        sink.end(existing.responseText ?? "");
        return { kind: "replay" };
      }
      if (existing.status === "pending") return { kind: "pending" };
      return { kind: "error", status: 502, error: existing.error ?? "upstream failed" };
    }
  }

  const [all, settings] = await Promise.all([listAllProviderModels(), getPricingSettings()]);
  const profit = Number(settings.profitPercent);
  const group = all.filter(
    (m) =>
      m.clientModelName.trim() === clientModelName &&
      m.enabled &&
      m.status === "active" &&
      m.providerStatus === "active",
  );
  if (group.length === 0) return { kind: "error", status: 404, error: "unknown model" };

  let messages = body.messages;
  messages = [
    {
      role: "system",
      content:
        "Always answer in the same language as the user's message. If the user writes in Persian, answer in Persian. Do not switch languages.",
    },
    ...messages,
  ];
  let searchCitations: string | null = null;

  const sell = computeSellRates(group, profit);
  const userSellRates = {
    costIn: n(sell.sellIn),
    costCache: n(sell.sellCache),
    costOut: n(sell.sellOut),
  };

  const toolCallFactor = config.SEARXNG_URL ? 2 : 1;
  const estimateUsage = {
    promptTokens: estimatePromptTokens(messages) * toolCallFactor,
    completionTokens: Math.max(1, Number(body.max_tokens ?? 256)) * toolCallFactor,
    cachedTokens: 0,
  };
  const estimateSell = s(computeCost(estimateUsage, userSellRates).cost);

  const reserved = await reserveUserCredit(userId, estimateSell);
  if (!reserved) return { kind: "error", status: 402, error: "insufficient credit" };

  let requestId: string;
  try {
    const [row] = await db
      .insert(requests)
      .values({
        userId,
        apiKeyId: apiKeyId ?? null,
        idempotencyKey: idempotencyKey ?? null,
        surface,
        stream: true,
        clientModelName,
        status: "pending",
        citations: searchCitations,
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
    if (idempotencyKey) {
      const [existing] = await db
        .select()
        .from(requests)
        .where(and(eq(requests.userId, userId), eq(requests.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (existing?.status === "completed") {
        sink.writeHead(200, SSE_HEADERS);
        sink.end(existing.responseText ?? "");
        return { kind: "replay" };
      }
      if (existing?.status === "pending") return { kind: "pending" };
    }
    throw err;
  }

  const routable = await listRoutableProviderModels(clientModelName);
  let lastError = "no provider available";
  let attempted = false;

  if (config.SEARXNG_URL && routable.length) {
    const provider = routable[0];
    try {
      const tool = await runToolRound(provider, body, messages, signal);
      const usage = tool.usage;
      const actualCost = computeCost(usage, {
        costIn: n(provider.costIn),
        costCache: n(provider.costCache),
        costOut: n(provider.costOut),
      }).cost;
      const actualSell = computeCost(usage, userSellRates).cost;

      await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
      await settleProviderBudget(provider.providerId, tool.estimateCost, s(actualCost), requestId);

      const responseBody = { ...(tool.json as Record<string, unknown>), model: clientModelName };
      const responseText = JSON.stringify(responseBody);
      await db
        .update(requests)
        .set({
          status: "completed",
          providerModelId: provider.id,
          providerId: provider.providerId,
          actualSell: s(actualSell),
          actualCost: s(actualCost),
          citations: tool.citations,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          cachedTokens: usage.cachedTokens,
          providerCostIn: provider.costIn,
          providerCostCache: provider.costCache,
          providerCostOut: provider.costOut,
          providerSentAt: tool.providerSentAt,
          providerReceivedAt: tool.providerReceivedAt,
          userSentAt: new Date(),
          responseText,
          completedAt: new Date(),
        })
        .where(eq(requests.id, requestId));

      sink.writeHead(200, SSE_HEADERS);
      sink.write(`data: ${JSON.stringify(responseBody)}\n\n`);
      if (onComplete) await onComplete(requestId);
      sink.end();
      return { kind: "started" };
    } catch (err) {
      lastError = (err as Error).message;
    }
  }

  for (const provider of routable) {
    const providerRates = {
      costIn: n(provider.costIn),
      costCache: n(provider.costCache),
      costOut: n(provider.costOut),
    };
    const estimateCost = s(computeCost(estimateUsage, providerRates).cost);

    const providerReserved = await reserveProviderBudget(provider.providerId, estimateCost);
    if (!providerReserved) {
      lastError = "provider budget exhausted";
      continue;
    }
    attempted = true;

    const providerSentAt = new Date();
    await db
      .update(requests)
      .set({
        providerSentAt,
        providerModelId: provider.id,
        providerId: provider.providerId,
        providerCostIn: provider.costIn,
        providerCostCache: provider.costCache,
        providerCostOut: provider.costOut,
      })
      .where(eq(requests.id, requestId));

    let headersSent = false;
    let raw = "";
    let content = "";
    let usage = { promptTokens: 0, completionTokens: 0, cachedTokens: 0 };
    let buffer = "";

    try {
      const stream = await openUpstreamStream(provider, { ...body, messages }, signal);
      const reader = stream.getReader();
      const decoder = new TextDecoder();

      while (true) {
        if (sink.destroyed) {
          await reader.cancel();
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;

        const text = decoder.decode(value, { stream: true });
        raw += text;

        if (!headersSent) {
          sink.writeHead(200, SSE_HEADERS);
          headersSent = true;
        }
        sink.write(text);

        buffer += text;
        let newline: number;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const json = JSON.parse(data) as {
              choices?: { delta?: { content?: string } }[];
              usage?: Record<string, unknown>;
            };
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) content += delta;
            if (json.usage) usage = parseUsage(json);
          } catch {
            // ignore malformed keep-alive lines
          }
        }
      }

      const providerReceivedAt = new Date();
      const finalUsage =
        usage.promptTokens > 0
          ? usage
          : {
              promptTokens: estimatePromptTokens(messages),
              completionTokens: Math.max(1, Math.ceil(content.length / 4)),
              cachedTokens: 0,
            };

      const actualCost = computeCost(finalUsage, providerRates).cost;
      const actualSell = computeCost(finalUsage, userSellRates).cost;

      await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
      await settleProviderBudget(provider.providerId, estimateCost, s(actualCost), requestId);

      await db
        .update(requests)
        .set({
          status: "completed",
          actualSell: s(actualSell),
          actualCost: s(actualCost),
          promptTokens: finalUsage.promptTokens,
          completionTokens: finalUsage.completionTokens,
          cachedTokens: finalUsage.cachedTokens,
          responseText: raw,
          providerReceivedAt,
          userSentAt: new Date(),
          completedAt: new Date(),
        })
        .where(eq(requests.id, requestId));

      if (onComplete) await onComplete(requestId);
      if (!sink.destroyed) sink.end();
      return { kind: "started" };
    } catch (err) {
      await refundProviderBudget(provider.providerId, estimateCost, requestId);
      lastError = (err as Error).message;

      if (headersSent) {
        const actualSell = computeCost(
          { promptTokens: estimatePromptTokens(messages), completionTokens: Math.max(1, Math.ceil(content.length / 4)), cachedTokens: 0 },
          userSellRates,
        ).cost;
        await settleUserCredit(userId, estimateSell, s(actualSell), requestId);
        await db
          .update(requests)
          .set({ status: "failed", error: lastError, responseText: raw, completedAt: new Date() })
          .where(eq(requests.id, requestId));
        if (!sink.destroyed) sink.end();
        return { kind: "started" };
      }
      continue;
    }
  }

  await refundUserCredit(userId, estimateSell, requestId, "all providers failed");
  await db
    .update(requests)
    .set({ status: "failed", error: lastError, completedAt: new Date() })
    .where(eq(requests.id, requestId));

  return { kind: "error", status: attempted ? 502 : 503, error: lastError };
}