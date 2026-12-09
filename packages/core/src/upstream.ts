import { config } from "./config";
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

export function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([timeoutSignal, signal]) : timeoutSignal;
  return fetch(url, { ...init, signal: combined });
}

function summarizeMessages(messages: CompletionRequest["messages"]) {
  return messages.map((message) => ({
    role: message.role,
    content:
      typeof message.content === "string"
        ? { type: "text", chars: message.content.length }
        : Array.isArray(message.content)
          ? message.content.map((part) =>
              part.type === "text"
                ? { type: "text", chars: part.text.length }
                : { type: "image_url", chars: part.image_url.url.length },
            )
          : null,
    toolCalls: message.tool_calls?.length ?? 0,
  }));
}

function summarizeResponse(text: string) {
  try {
    const json = JSON.parse(text) as {
      choices?: {
        finish_reason?: string;
        message?: { tool_calls?: { function?: { name?: string } }[] };
      }[];
      usage?: Record<string, unknown>;
    };
    return {
      finishReason: json.choices?.[0]?.finish_reason ?? null,
      toolNames:
        json.choices?.[0]?.message?.tool_calls?.map((c) => c.function?.name ?? "unknown") ??
        [],
      usage: json.usage ?? null,
    };
  } catch {
    return { bytes: text.length };
  }
}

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
  signal?: AbortSignal,
): Promise<unknown> {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;

  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${decryptSecret(provider.apiKeyEnc)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ ...body, model: provider.upstreamModelId, stream: false }),
    },
    config.UPSTREAM_TIMEOUT_MS,
    signal,
  );

  const text = await res.text();
  if (config.DEBUG_LLM_LOGS) {
    console.log(
      "[llm] request",
      JSON.stringify({
        model: provider.upstreamModelId,
        messages: summarizeMessages(body.messages),
        tools: body.tools ? "present" : undefined,
      }),
    );
    console.log("[llm] response", summarizeResponse(text));
  }
  if (!res.ok) {
    throw new Error(`upstream ${res.status}: ${text.slice(0, 500)}`);
  }
  return JSON.parse(text) as unknown;
}

export async function openUpstreamStream(
  provider: RoutableProviderModel,
  body: CompletionRequest,
  signal?: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  const base = provider.baseUrl.replace(/\/+$/, "");
  const url = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;

  const res = await fetchWithTimeout(
    url,
    {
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
    },
    config.UPSTREAM_TIMEOUT_MS,
    signal,
  );
  if (config.DEBUG_LLM_LOGS) {
    console.log(
      "[llm stream] request",
      JSON.stringify({
        model: provider.upstreamModelId,
        messages: summarizeMessages(body.messages),
        tools: body.tools ? "present" : undefined,
      }),
    );
  }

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

  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${decryptSecret(provider.apiKeyEnc)}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ ...body, model: provider.upstreamModelId }),
    },
    config.UPSTREAM_TIMEOUT_MS,
  );

  const text = await res.text();
  if (!res.ok) throw new Error(`upstream ${res.status}: ${text.slice(0, 500)}`);
  const json = JSON.parse(text) as { data?: { url?: string; b64_json?: string; revised_prompt?: string }[] };
  return json.data?.[0] ?? {};
}