import {
  createProviderModel,
  deleteProviderModel,
  getProviderModel,
  listProviderModels,
  updateProviderModel,
  upsertClientModel,
} from "@ai-router/core/provider-models";
import { getProvider } from "@ai-router/core/providers";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { providerModelFormPage, providerModelsListPage } from "../ui";

const schema = z.object({
  upstreamModelId: z.string().trim().min(1, "Upstream model id is required"),
  costIn: z.coerce.number().min(0, "Cost in must be >= 0"),
  costCache: z.coerce.number().min(0, "Cost cache must be >= 0"),
  costOut: z.coerce.number().min(0, "Cost out must be >= 0"),
  priority: z.coerce.number().int("Priority must be an integer"),
  enabled: z.enum(["true", "false"]).transform((v) => v === "true"),
  supportsText: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  supportsImage: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  supportsImageInput: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  supportsImageGeneration: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  status: z.enum(["active", "disabled"]),
});

function asBody(req: unknown): Record<string, unknown> {
  return (req as { body?: Record<string, unknown> }).body ?? {};
}

export async function registerProviderModelRoutes(app: FastifyInstance) {
  app.get("/providers/:id/models", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const provider = await getProvider(id);
    if (!provider) {
      reply.code(404).send("Not found");
      return;
    }
    const items = await listProviderModels(id);
    reply.type("text/html").send(providerModelsListPage(provider, items));
  });

  app.get("/providers/:id/models/new", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const provider = await getProvider(id);
    if (!provider) {
      reply.code(404).send("Not found");
      return;
    }
    reply.type("text/html").send(providerModelFormPage(provider, null));
  });

  app.post("/providers/:id/models", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const provider = await getProvider(id);
    if (!provider) {
      reply.code(404).send("Not found");
      return;
    }

    const parsed = schema.safeParse(asBody(req));
    if (!parsed.success) {
      reply.type("text/html").send(providerModelFormPage(provider, null, "Invalid input. Check all fields."));
      return;
    }

    try {
      await createProviderModel(id, {
        ...parsed.data,
        costIn: parsed.data.costIn.toFixed(6),
        costCache: parsed.data.costCache.toFixed(6),
        costOut: parsed.data.costOut.toFixed(6),
      });
      if (parsed.data.clientModelName) {
        await upsertClientModel(
          parsed.data.clientModelName,
          parsed.data.supportsText,
          parsed.data.supportsImageInput,
          parsed.data.supportsImageGeneration,
        );
      }
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply
          .type("text/html")
          .send(providerModelFormPage(provider, null, "That upstream model id already exists for this provider."));
        return;
      }
      throw err;
    }

    reply.redirect(`/providers/${id}/models`);
  });

  app.get("/providers/:id/models/:mid/edit", { preHandler: requireAdmin }, async (req, reply) => {
    const { id, mid } = req.params as { id: string; mid: string };
    const provider = await getProvider(id);
    const model = await getProviderModel(mid);
    if (!provider || !model) {
      reply.code(404).send("Not found");
      return;
    }
    reply.type("text/html").send(providerModelFormPage(provider, model));
  });

  app.post("/providers/:id/models/:mid", { preHandler: requireAdmin }, async (req, reply) => {
    const { id, mid } = req.params as { id: string; mid: string };
    const provider = await getProvider(id);
    if (!provider) {
      reply.code(404).send("Not found");
      return;
    }

    const parsed = schema.safeParse(asBody(req));
    if (!parsed.success) {
      reply
        .type("text/html")
        .send(providerModelFormPage(provider, await getProviderModel(mid), "Invalid input. Check all fields."));
      return;
    }

    try {
      await updateProviderModel(mid, {
        ...parsed.data,
        costIn: parsed.data.costIn.toFixed(6),
        costCache: parsed.data.costCache.toFixed(6),
        costOut: parsed.data.costOut.toFixed(6),
      });
      if (parsed.data.clientModelName) {
        await upsertClientModel(
          parsed.data.clientModelName,
          parsed.data.supportsText,
          parsed.data.supportsImageInput,
          parsed.data.supportsImageGeneration,
        );
      }
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply
          .type("text/html")
          .send(
            providerModelFormPage(
              provider,
              await getProviderModel(mid),
              "That upstream model id already exists for this provider.",
            ),
          );
        return;
      }
      throw err;
    }

    reply.redirect(`/providers/${id}/models`);
  });

  app.post("/providers/:id/models/:mid/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id, mid } = req.params as { id: string; mid: string };
    await deleteProviderModel(mid);
    reply.redirect(`/providers/${id}/models`);
  });
}