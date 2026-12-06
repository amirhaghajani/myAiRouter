import { config } from "./config";

export type SearchResult = { title: string; url: string; content: string };

export const webSearchTool = {
  type: "function" as const,
  function: {
    name: "web_search",
    description: "Search the live web for current information. Use for news, dates, prices, or anything time-sensitive.",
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

export async function webSearch(query: string): Promise<SearchResult[]> {
  if (!config.SEARXNG_URL) return [];

  try {
    const url = `${config.SEARXNG_URL.replace(/\/+$/, "")}/search?q=${encodeURIComponent(
      query,
    )}&format=json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: SearchResult[] };
    return (json.results ?? []).slice(0, 5);
  } catch (err) {
    console.log("[search] error:", (err as Error).message);
    return [];
  }
}

export function formatSearchContext(results: SearchResult[]): string {
  return results
    .map((r, index) => `[${index + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");
}