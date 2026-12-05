import { and, asc, desc, eq, lt } from "drizzle-orm";
import { db } from "./db";
import { conversations, messages, requests } from "./schema";

export async function listConversations(userId: string) {
  return db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, userId))
    .orderBy(desc(conversations.createdAt));
}

export async function createConversation(userId: string, clientModelName: string) {
  const [row] = await db
    .insert(conversations)
    .values({ userId, clientModelName })
    .returning();
  return row;
}

export async function getConversation(
  userId: string,
  id: string,
  before?: Date,
  limit = 20,
) {
  const [conversation] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .limit(1);
  if (!conversation) return null;

  const rows = await listMessagesWithUsage(id, before, limit);
  return { conversation, messages: rows, hasMore: rows.length === limit };
}

export type MessageWithUsage = {
  id: string;
  role: string;
  content: string;
  createdAt: Date;
  promptTokens: number | null;
  completionTokens: number | null;
  cachedTokens: number | null;
  actualSell: string | null;
  status: string | null;
};

export async function listMessagesWithUsage(
  conversationId: string,
  before?: Date,
  limit = 20,
): Promise<MessageWithUsage[]> {
  const rows = await db
    .select({
      id: messages.id,
      role: messages.role,
      content: messages.content,
      createdAt: messages.createdAt,
      promptTokens: requests.promptTokens,
      completionTokens: requests.completionTokens,
      cachedTokens: requests.cachedTokens,
      actualSell: requests.actualSell,
      status: requests.status,
    })
    .from(messages)
    .leftJoin(requests, eq(messages.requestId, requests.id))
    .where(
      before
        ? and(eq(messages.conversationId, conversationId), lt(messages.createdAt, before))
        : eq(messages.conversationId, conversationId),
    )
    .orderBy(desc(messages.createdAt))
    .limit(limit);

  return rows.reverse();
}

export async function addMessage(
  conversationId: string,
  role: string,
  content: string,
  requestId?: string,
) {
  const [row] = await db
    .insert(messages)
    .values({ conversationId, role, content, requestId: requestId ?? null })
    .returning();
  return row;
}

export async function updateConversationTitle(conversationId: string, title: string) {
  await db.update(conversations).set({ title }).where(eq(conversations.id, conversationId));
}

export async function updateConversationModel(conversationId: string, clientModelName: string) {
  await db
    .update(conversations)
    .set({ clientModelName })
    .where(eq(conversations.id, conversationId));
}

export async function getRequestUsage(userId: string, requestId: string) {
  const [row] = await db
    .select({
      id: requests.id,
      promptTokens: requests.promptTokens,
      completionTokens: requests.completionTokens,
      cachedTokens: requests.cachedTokens,
      actualSell: requests.actualSell,
      status: requests.status,
      responseText: requests.responseText,
    })
    .from(requests)
    .where(and(eq(requests.id, requestId), eq(requests.userId, userId)))
    .limit(1);
  return row ?? null;
}

export function parseSSEContent(raw: string): string {
  let content = "";
  for (const line of raw.split("\n")) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    try {
      const json = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
      content += json.choices?.[0]?.delta?.content ?? "";
    } catch {
      // ignore non-JSON lines
    }
  }
  return content;
}