import { decryptSecret } from "./crypto";
import type { RoutableProviderModel } from "./provider-models";

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: string;
  content: string | ContentPart[] | null;
  tool_calls?: unknown[];
  tool_call_id?: string;
};

export type CompletionRequest = {
  model: string;
  messages: ChatMessage[];
  max_tokens?: number;
  temperature?: number;
  tools?: unknown[];
  tool_choice?: unknown;
  [key: string]: unknown;
};

export type ParsedUsage = {
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
};

export function parseUsage(json: unknown): ParsedUsage {
  const usage = (json as { usage?: Record<string, unknown> })?.usage ?? {};
  const details =
    (usage.prompt_tokens_details as Record<string, unknown> | undefined) ?? undefined;
  return {
    promptTokens: Number(usage.prompt_tokens ?? 0),
    completionTokens: Number(usage.completion_tokens ?? 0),
    cachedTokens: Number(details?.cached_tokens ?? 0),
  };
}

export async function callUpstream(
  provider: RoutableProviderModel,
  body: CompletionRequest,
): Promise<unknown> {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${decryptSecret(provider.apiKeyEnc)}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ ...body, model: provider.upstreamModelId, stream: false }),
  });

  const text = await res.text();
  console.log(
    "[llm] request",
    JSON.stringify({ model: provider.upstreamModelId, messages: body.messages, tools: body.tools }).slice(0, 3000),
  );
  console.log("[llm] response", text.slice(0, 3000));
  if (!res.ok) {
    throw new Error(`upstream ${res.status}: ${text.slice(0, 500)}`);
  }
  return JSON.parse(text) as unknown;
}

export async function openUpstreamStream(
  provider: RoutableProviderModel,
  body: CompletionRequest,
): Promise<ReadableStream<Uint8Array>> {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${decryptSecret(provider.apiKeyEnc)}`,
      "content-type": "application/json",
      accept: "text/event-stream",
    },
    body: JSON.stringify({
      ...body,
      model: provider.upstreamModelId,
      stream: true,
      stream_options: { include_usage: true },
    }),
  });
  console.log(
    "[llm stream] request",
    JSON.stringify({ model: provider.upstreamModelId, messages: body.messages, tools: body.tools }).slice(0, 3000),
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`upstream ${res.status}: ${text.slice(0, 500)}`);
  }
  if (!res.body) throw new Error("upstream returned no stream");
  return res.body;
}

export type ImageRequest = {
  model: string;
  prompt: string;
  n?: number;
  size?: string;
};

export async function callImageGeneration(
  provider: RoutableProviderModel,
  body: ImageRequest,
): Promise<{ url?: string; b64_json?: string; revised_prompt?: string }> {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/images/generations") ? base : `${base}/images/generations`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${decryptSecret(provider.apiKeyEnc)}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ ...body, model: provider.upstreamModelId }),
  });

  const text = await res.text();
  if (!res.ok) throw new Error(`upstream ${res.status}: ${text.slice(0, 500)}`);
  const json = JSON.parse(text) as { data?: { url?: string; b64_json?: string; revised_prompt?: string }[] };
  return json.data?.[0] ?? {};
}