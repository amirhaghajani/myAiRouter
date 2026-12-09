import { handleCompletion, handleStreamingCompletion } from "@ai-router/core/completion";
import { findUserByApiKey } from "@ai-router/core/keys";
import type { CompletionRequest } from "@ai-router/core/upstream";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

export async function requireApiKey(req: FastifyRequest, reply: FastifyReply) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    reply.code(401).send({ error: "missing api key" });
    return;
  }
  const key = await findUserByApiKey(header.slice(7).trim());
  if (!key) {
    reply.code(401).send({ error: "invalid api key" });
    return;
  }
  req.user = { sub: key.userId, email: "", isAdmin: false };
  (req as unknown as { apiKeyId: string }).apiKeyId = key.id;
}

export async function registerCompletionRoutes(app: FastifyInstance) {
  app.post("/v1/chat/completions", { preHandler: requireApiKey }, async (req, reply) => {
    const body = req.body as CompletionRequest;
    if (!body || typeof body.model !== "string" || !Array.isArray(body.messages)) {
      reply.code(400).send({ error: "model and messages are required" });
      return;
    }

    const key = req.headers["idempotency-key"];
    const idempotencyKey = typeof key === "string" && key.trim() ? key.trim() : null;
    const controller = new AbortController();
    reply.raw.once("close", () => controller.abort());

    if (body.stream === true) {
      reply.hijack();
      const result = await handleStreamingCompletion(
        req.user.sub,
        body,
        idempotencyKey,
        "api",
        (req as unknown as { apiKeyId: string }).apiKeyId,
        reply.raw as unknown as import("@ai-router/core/completion").StreamSink,
        undefined,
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
      return;
    }

    const result = await handleCompletion(
      req.user.sub,
      body,
      idempotencyKey,
      "api",
      (req as unknown as { apiKeyId: string }).apiKeyId,
      controller.signal,
    );

    if (result.kind === "ok" || result.kind === "replay") {
      reply
        .header("idempotent-replay", result.kind === "replay" ? "true" : "false")
        .send(result.body);
      return;
    }
    if (result.kind === "pending") {
      reply.code(202).send({ status: "pending" });
      return;
    }
    reply.code(result.status).send({ error: result.error });
  });
}