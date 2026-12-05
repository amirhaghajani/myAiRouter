import { createHash } from "node:crypto";
import {
  addMessage,
  createConversation,
  getConversation,
  getRequestUsage,
  listConversations,
  parseSSEContent,
  updateConversationModel,
  updateConversationTitle,
} from "@ai-router/core/chat";
import { handleStreamingCompletion } from "@ai-router/core/completion";
import { listClientCatalog } from "@ai-router/core/public-models";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { requireAuth } from "../auth";
import { chatPage } from "../ui";

export async function requireApiAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    reply.code(401).send({ error: "unauthorized" });
  }
}

export async function registerChatRoutes(app: FastifyInstance) {
  app.get("/chat", { preHandler: requireAuth }, async (req, reply) => {
    const models = await listClientCatalog();
    reply
      .type("text/html")
      .send(chatPage(models.map((m) => ({ name: m.name, capabilities: m.capabilities }))));
  });

  app.get("/api/conversations", { preHandler: requireApiAuth }, async (req, reply) => {
    reply.send(await listConversations(req.user.sub));
  });

  app.post("/api/conversations", { preHandler: requireApiAuth }, async (req, reply) => {
    const parsed = z
      .object({ clientModelName: z.string().trim().min(1) })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "clientModelName is required" });
      return;
    }
    reply.send(await createConversation(req.user.sub, parsed.data.clientModelName));
  });

  app.patch("/api/conversations/:id", { preHandler: requireApiAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({ clientModelName: z.string().trim().min(1) })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "clientModelName is required" });
      return;
    }
    const conv = await getConversation(req.user.sub, id);
    if (!conv) {
      reply.code(404).send({ error: "not found" });
      return;
    }
    await updateConversationModel(id, parsed.data.clientModelName);
    reply.send({ ok: true });
  });

  app.get("/api/conversations/:id", { preHandler: requireApiAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const conv = await getConversation(req.user.sub, id);
    if (!conv) {
      reply.code(404).send({ error: "not found" });
      return;
    }
    reply.send(conv);
  });

  app.post(
    "/api/conversations/:id/messages",
    { preHandler: requireApiAuth },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const parsed = z.object({ content: z.string().trim().min(1) }).safeParse(req.body);
      if (!parsed.success) {
        reply.code(400).send({ error: "content is required" });
        return;
      }

const q = req.query as { before?: string } | undefined;
    const parsedBefore = q?.before ? new Date(q.before) : undefined;
    const before = parsedBefore && !Number.isNaN(parsedBefore.getTime()) ? parsedBefore : undefined;
    const conv = await getConversation(req.user.sub, id, before, 20);
      if (!conv) {
        reply.code(404).send({ error: "not found" });
        return;
      }

      const content = parsed.data.content;
      const fingerprint = createHash("sha256")
        .update(`${id}:${conv.messages.length}:${content}`)
        .digest("hex");

      await addMessage(id, "user", content);
      if (conv.messages.length === 0) {
        await updateConversationTitle(id, content.slice(0, 60));
      }

      const history = [
        ...conv.messages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content },
      ];

      reply.hijack();
      const result = await handleStreamingCompletion(
        req.user.sub,
        { model: conv.conversation.clientModelName, messages: history, stream: true },
        fingerprint,
        "chat",
        null,
        reply.raw as unknown as import("@ai-router/core/completion").StreamSink,
        async (requestId) => {
          const usage = await getRequestUsage(req.user.sub, requestId);
          const assistantContent = parseSSEContent(usage?.responseText ?? "");
          await addMessage(id, "assistant", assistantContent, requestId);
          reply.raw.write(
            `data: ${JSON.stringify({
              type: "meta",
              requestId,
              promptTokens: usage?.promptTokens ?? 0,
              completionTokens: usage?.completionTokens ?? 0,
              cachedTokens: usage?.cachedTokens ?? 0,
              actualSell: usage?.actualSell ?? "0",
            })}\n\n`,
          );
        },
      );

      if (result.kind === "error") {
        reply.raw.writeHead(result.status, { "content-type": "application/json" });
        reply.raw.end(JSON.stringify({ error: result.error }));
        return;
      }
      if (result.kind === "pending") {
        reply.raw.writeHead(202, { "content-type": "application/json" });
        reply.raw.end(JSON.stringify({ status: "pending" }));
      }
    },
  );
}