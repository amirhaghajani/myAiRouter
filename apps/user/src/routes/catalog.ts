import { listClientCatalog } from "@ai-router/core/public-models";
import type { FastifyInstance } from "fastify";
import { catalogPage } from "../ui";

export async function registerCatalogRoutes(app: FastifyInstance) {
  app.get("/v1/models", async (_req, reply) => {
    const items = await listClientCatalog();
    const data = items.map((i) => ({
      id: i.name,
      object: "model",
      created: Math.floor(Date.now() / 1000),
      owned_by: "ai-router",
        capabilities: i.capabilities,
      sell_in_per_1m: Number(i.sellIn),
      sell_cache_per_1m: Number(i.sellCache),
      sell_out_per_1m: Number(i.sellOut),
    }));
    reply.send({ object: "list", data });
  });

  app.get("/models", async (_req, reply) => {
    const items = await listClientCatalog();
    reply.type("text/html").send(
      catalogPage(
        items.map((i) => ({
name: i.name,
            sellIn: i.sellIn,
            sellCache: i.sellCache,
            sellOut: i.sellOut,
            capabilities: i.capabilities,
        })),
      ),
    );
  });
}