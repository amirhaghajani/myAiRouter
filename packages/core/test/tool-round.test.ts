import { eq } from "drizzle-orm";
import { createServer } from "node:http";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  estimatePromptTokens,
  runToolRound,
  sumUsage,
} from "../src/completion";
import { config } from "../src/config";
import { db, pool } from "../src/db";
import { createProviderModel, listRoutableProviderModels } from "../src/provider-models";
import { createProvider } from "../src/providers";
import { providers } from "../src/schema";

const ORIGINAL_SEARXNG_URL = config.SEARXNG_URL;
let server: ReturnType<typeof createServer>;
let baseUrl = "";
let chatHits = 0;
let searchHits = 0;
let secondRequestBody: any;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.url?.startsWith("/search")) {
        searchHits++;
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify({
            results: [
              {
                title: "Example headline",
                url: "https://example.com/story",
                content: "A sufficiently detailed search result snippet for tests.",
              },
            ],
          }),
        );
        return;
      }

      chatHits++;
      res.setHeader("content-type", "application/json");
      if (chatHits === 1) {
        res.end(
          JSON.stringify({
            choices: [
              {
                finish_reason: "tool_calls",
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "call-1",
                      type: "function",
                      function: {
                        name: "web_search",
                        arguments: JSON.stringify({ query: "latest news" }),
                      },
                    },
                    {
                      id: "call-2",
                      type: "function",
                      function: {
                        name: "web_search",
                        arguments: JSON.stringify({ query: "  Latest   News " }),
                      },
                    },
                    {
                      id: "call-3",
                      type: "function",
                      function: { name: "other_tool", arguments: "{}" },
                    },
                    {
                      id: "call-4",
                      type: "function",
                      function: { name: "web_search", arguments: "not-json" },
                    },
                  ],
                },
              },
            ],
            usage: {
              prompt_tokens: 10,
              completion_tokens: 2,
              prompt_tokens_details: { cached_tokens: 1 },
            },
          }),
        );
        return;
      }

      secondRequestBody = JSON.parse(body || "{}") as any;
      res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: "stop",
              message: { role: "assistant", content: "Final answer" },
            },
          ],
          usage: {
            prompt_tokens: 20,
            completion_tokens: 3,
            prompt_tokens_details: { cached_tokens: 4 },
          },
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  baseUrl = `http://127.0.0.1:${port}/v1`;
  (config as { SEARXNG_URL?: string }).SEARXNG_URL = `http://127.0.0.1:${port}`;
});

afterEach(async () => {
  chatHits = 0;
  searchHits = 0;
  secondRequestBody = undefined;
  await db.delete(providers);
});

afterAll(async () => {
  (config as { SEARXNG_URL?: string }).SEARXNG_URL = ORIGINAL_SEARXNG_URL;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

describe("prompt estimation helpers", () => {
  it("counts text, vision parts, tool calls, and null content", () => {
    expect(
      estimatePromptTokens([
        { role: "user", content: "abcd" },
        {
          role: "user",
          content: [
            { type: "text", text: "abcd" },
            { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
          ],
        },
        {
          role: "assistant",
          content: null,
          tool_calls: [{ id: "call-1", function: { name: "web_search", arguments: "{}" } }],
        },
      ]),
    ).toBeGreaterThan(1000);
  });

  it("sums usage from both LLM calls", () => {
    expect(
      sumUsage(
        { promptTokens: 10, completionTokens: 2, cachedTokens: 1 },
        { promptTokens: 20, completionTokens: 3, cachedTokens: 4 },
      ),
    ).toEqual({ promptTokens: 30, completionTokens: 5, cachedTokens: 5 });
  });
});

describe("runToolRound", () => {
  it("answers every tool call, dedupes searches, and sums usage", async () => {
    const provider = await createProvider({
      name: "Tool Provider",
      baseUrl,
      apiKey: "sk-tool",
      budgetRemaining: "100",
      currency: "USD",
      status: "active",
    });
    await createProviderModel(provider.id, {
      upstreamModelId: "tool-model",
      clientModelName: "tool-client",
      costIn: "1",
      costCache: "1",
      costOut: "1",
      priority: 1,
      enabled: true,
      status: "active",
    });

    const [routable] = await listRoutableProviderModels("tool-client");
    const result = await runToolRound(
      routable,
      { model: "tool-client", messages: [{ role: "user", content: "latest news" }] },
      [{ role: "user", content: "latest news" }],
    );

    expect(result.usage).toEqual({
      promptTokens: 30,
      completionTokens: 5,
      cachedTokens: 5,
    });
    expect(chatHits).toBe(2);
    expect(searchHits).toBe(1);
    expect(result.citations).toContain("Example headline");

    const toolMessages = secondRequestBody.messages.filter(
      (m: any) => m.role === "tool",
    );
    expect(toolMessages.map((m: any) => m.tool_call_id)).toEqual([
      "call-1",
      "call-2",
      "call-3",
      "call-4",
    ]);
    expect(toolMessages[2].content).toContain("unsupported tool");
    expect(toolMessages[3].content).toContain("invalid web_search query");

    const [stored] = await db.select().from(providers).where(eq(providers.id, provider.id));
    expect(Number(stored.budgetRemaining)).toBeLessThan(100);
    expect(Number(result.estimateCost)).toBeGreaterThan(0);
  });
});