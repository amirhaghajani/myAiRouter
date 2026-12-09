import { createHash } from "node:crypto";
import {
  addMessage,
  createConversation,
  deleteConversation,
  deleteMessagesFrom,
  getConversation,
  getRequestUsage,
  listConversations,
  parseSSEContent,
  updateConversationModel,
  updateConversationTitle,
} from "@ai-router/core/chat";
import { handleStreamingCompletion } from "@ai-router/core/completion";
import { getChatFile, readChatFile, toDataUrl } from "@ai-router/core/files";
import { generateImage } from "@ai-router/core/images";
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
    "/api/conversations/:id/delete",
    { preHandler: requireApiAuth },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      await deleteConversation(req.user.sub, id);
      reply.send({ ok: true });
    },
  );

  app.delete(
    "/api/conversations/:id/messages/:mid",
    { preHandler: requireApiAuth },
    async (req, reply) => {
      const { id, mid } = req.params as { id: string; mid: string };
      const conv = await getConversation(req.user.sub, id);
      if (!conv) {
        reply.code(404).send({ error: "not found" });
        return;
      }
      await deleteMessagesFrom(id, mid);
      reply.send({ ok: true });
    },
  );

  app.post(
    "/api/conversations/:id/messages",
    { preHandler: requireApiAuth },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const parsed = z
        .object({
          content: z.string().trim().min(1),
          fileIds: z.array(z.string().uuid()).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        reply.code(400).send({ error: "content is required" });
        return;
      }

      const conv = await getConversation(req.user.sub, id);
      if (!conv) {
        reply.code(404).send({ error: "not found" });
        return;
      }

      const content = parsed.data.content;
      const fileIds = parsed.data.fileIds ?? [];
      const fingerprint = createHash("sha256")
        .update(`${id}:${conv.messages.length}:${content}:${fileIds.join(",")}`)
        .digest("hex");

      await addMessage(id, "user", content, undefined, fileIds);
      if (conv.messages.length === 0) {
        await updateConversationTitle(id, content.slice(0, 60));
      }

      const catalog = await listClientCatalog();
      const capabilities = catalog.find((c) => c.name === conv.conversation.clientModelName)?.capabilities;
      if (capabilities?.includes("image-gen")) {
        reply.hijack();
        const image = await generateImage(req.user.sub, conv.conversation.clientModelName, content);
        if (image.kind === "error") {
          reply.raw.writeHead(image.status, { "content-type": "application/json" });
          reply.raw.end(JSON.stringify({ error: image.error }));
          return;
        }
        const fileId = image.url.split("/").pop() ?? "";
        await addMessage(id, "assistant", image.revisedPrompt ?? "", undefined, fileId ? [fileId] : []);
        reply.raw.writeHead(200, { "content-type": "text/event-stream" });
        reply.raw.write(
          `data: ${JSON.stringify({ type: "image", url: image.url, revisedPrompt: image.revisedPrompt })}\n\n`,
        );
        reply.raw.end();
        return;
      }

      const history = await Promise.all(
        conv.messages.map(async (m) => {
          const attachments = (m as unknown as { attachments?: { id: string }[] }).attachments ?? [];
          if (!attachments.length) return { role: m.role, content: m.content };
          const parts: import("@ai-router/core/upstream").ContentPart[] = [
            { type: "text", text: m.content },
          ];
          for (const a of attachments) {
            const row = await getChatFile(req.user.sub, a.id);
            if (row) {
              const buffer = await readChatFile(row);
              parts.push({ type: "image_url", image_url: { url: toDataUrl(row, buffer) } });
            }
          }
          return { role: m.role, content: parts };
        }),
      );

      const newParts: import("@ai-router/core/upstream").ContentPart[] = [
        { type: "text", text: content },
      ];
      for (const fileId of fileIds) {
        const row = await getChatFile(req.user.sub, fileId);
        if (row) {
          const buffer = await readChatFile(row);
          newParts.push({ type: "image_url", image_url: { url: toDataUrl(row, buffer) } });
        }
      }
      history.push({ role: "user", content: newParts });

      const controller = new AbortController();
      reply.raw.once("close", () => controller.abort());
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
          const raw = usage?.responseText ?? "";
          let assistantContent = parseSSEContent(raw);
          if (!assistantContent && raw.trim().startsWith("{")) {
            try {
              assistantContent =
                (JSON.parse(raw) as { choices?: { message?: { content?: string } }[] })
                  .choices?.[0]?.message?.content ?? "";
            } catch {
              // ignore
            }
          }
          await addMessage(id, "assistant", assistantContent, requestId);
          reply.raw.write(
            `data: ${JSON.stringify({
              type: "meta",
              requestId,
              promptTokens: usage?.promptTokens ?? 0,
              completionTokens: usage?.completionTokens ?? 0,
              cachedTokens: usage?.cachedTokens ?? 0,
              actualSell: usage?.actualSell ?? "0",
              citations: usage?.citations ?? null,
            })}\n\n`,
          );
        },
        controller.signal,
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