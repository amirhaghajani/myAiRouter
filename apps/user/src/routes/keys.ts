import { createApiKey, listApiKeys, revokeApiKey } from "@ai-router/core/keys";
import { listClientCatalog } from "@ai-router/core/public-models";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../auth";
import { keysPage } from "../ui";

export async function registerKeyRoutes(app: FastifyInstance) {
  app.get("/keys", { preHandler: requireAuth }, async (req, reply) => {
    const [keys, models] = await Promise.all([
      listApiKeys(req.user.sub),
      listClientCatalog(),
    ]);
    reply
      .type("text/html")
      .send(keysPage(keys, models.map((m) => m.name), `${req.protocol}://${req.headers.host}/v1`));
  });

  app.get("/api/keys", { preHandler: requireAuth }, async (req, reply) => {
    reply.send(await listApiKeys(req.user.sub));
  });

  app.post("/api/keys", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = z
      .object({ name: z.string().trim().min(1, "name is required").max(60) })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "name is required" });
      return;
    }
    const raw = await createApiKey(req.user.sub, parsed.data.name);
    reply.send({ raw });
  });

  app.post("/api/keys/:id/revoke", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await revokeApiKey(req.user.sub, id);
    reply.send({ ok: true });
  });
}