import { config } from "./config";

export type SearchResult = { title: string; url: string; content: string };

export const webSearchTool = {
  type: "function" as const,
  function: {
    name: "web_search",
    description: "Search the live web for current information. Use for news, dates, prices, or anything time-sensitive. Prefer specific, focused queries (e.g. 'latest AI news today', 'gold price today').",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "Search query" } },
      required: ["query"],
    },
  },
};

const KEYWORDS = [
  "news",
  "today",
  "date",
  "latest",
  "current",
  "price",
  "web",
  "internet",
  "اخبار",
  "خبر",
  "آخرین",
  "امروز",
  "تاریخ",
  "قیمت",
  "جدید",
  "وب",
  "جستجو",
];

export function shouldSearch(text: string): boolean {
  const normalized = text.toLowerCase();
  return KEYWORDS.some((keyword) => normalized.includes(keyword));
}

export async function webSearch(
  query: string,
  opts: { timeRange?: string; categories?: string; language?: string } = {},
): Promise<SearchResult[]> {
  if (!config.SEARXNG_URL) return [];

  try {
    const params = new URLSearchParams({
      q: query,
      format: "json",
      safesearch: "0",
    });
    if (opts.timeRange) params.set("time_range", opts.timeRange);
    if (opts.categories) params.set("categories", opts.categories);
    if (opts.language) params.set("language", opts.language);

    const url = `${config.SEARXNG_URL.replace(/\/+$/, "")}/search?${params.toString()}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(config.SEARCH_TIMEOUT_MS) });
    if (!res.ok) {
      if (config.DEBUG_LLM_LOGS) console.log("[search] http", res.status);
      return [];
    }
    const json = (await res.json()) as { results?: SearchResult[] };
    return (json.results ?? [])
      .filter((r) => (r.content ?? "").length > 40)
      .slice(0, 10);
  } catch (err) {
    if (config.DEBUG_LLM_LOGS) console.log("[search] error:", (err as Error).message);
    return [];
  }
}

export function detectLanguage(query: string): string {
  return /[\u0600-\u06FF]/.test(query) ? "fa" : "en";
}

export function formatSearchContext(results: SearchResult[]): string {
  return results
    .map((r, index) => `[${index + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");
}