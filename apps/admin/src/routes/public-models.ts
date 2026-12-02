import { listAllProviderModels } from "@ai-router/core/provider-models";
import {
  createPublicModel,
  deletePublicModel,
  listPublicModelsWithRates,
  mapProviderModel,
  unmapProviderModel,
  updatePublicModel,
} from "@ai-router/core/public-models";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { publicModelsPage } from "../ui";

async function render(reply: import("fastify").FastifyReply, error?: string) {
  const [items, providerModels] = await Promise.all([
    listPublicModelsWithRates(),
    listAllProviderModels(),
  ]);
  const html = publicModelsPage(items, providerModels.map((pm) => ({
    id: pm.id,
    label: `${pm.providerName} · ${pm.upstreamModelId}`,
  })));
  reply.type("text/html").send(
    error ? html.replace("</body>", `<p class="error">${error}</p></body>`) : html,
  );
}

export async function registerPublicModelRoutes(app: FastifyInstance) {
  app.get("/public-models", { preHandler: requireAdmin }, async (_req, reply) => {
    await render(reply);
  });

  app.post("/public-models", { preHandler: requireAdmin }, async (req, reply) => {
    const body = req.body as { name?: string } | undefined;
    const name = body?.name?.trim() ?? "";
    if (!name) {
      await render(reply, "Name is required.");
      return;
    }
    try {
      await createPublicModel(name);
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        await render(reply, "That public model already exists.");
        return;
      }
      throw err;
    }
    reply.redirect("/public-models");
  });

  app.post("/public-models/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        name: z.string().trim().min(1),
        enabled: z.enum(["true", "false"]).transform((v) => v === "true"),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send("Invalid input");
      return;
    }
    try {
      await updatePublicModel(id, parsed.data);
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        await render(reply, "That public model already exists.");
        return;
      }
      throw err;
    }
    reply.redirect("/public-models");
  });

  app.post("/public-models/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deletePublicModel(id);
    reply.redirect("/public-models");
  });

  app.post("/public-models/:id/map", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const providerModelId = (req.body as { providerModelId?: string } | undefined)?.providerModelId;
    if (!providerModelId) {
      reply.code(400).send("providerModelId is required");
      return;
    }
    await mapProviderModel(id, providerModelId);
    reply.redirect("/public-models");
  });

  app.post("/public-models/:id/unmap", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const providerModelId = (req.body as { providerModelId?: string } | undefined)?.providerModelId;
    if (!providerModelId) {
      reply.code(400).send("providerModelId is required");
      return;
    }
    await unmapProviderModel(id, providerModelId);
    reply.redirect("/public-models");
  });
}