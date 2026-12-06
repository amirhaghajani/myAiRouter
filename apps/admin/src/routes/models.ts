import {
  createProviderModel,
  deleteProviderModel,
  getProviderModel,
  listAllProviderModels,
  updateProviderModel,
  upsertClientModel,
} from "@ai-router/core/provider-models";
import { getProvider, listProviders } from "@ai-router/core/providers";
import { getPricingSettings, updateProfitPercent } from "@ai-router/core/settings";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { modelsPage } from "../ui";

const modelSchema = z.object({
  upstreamModelId: z.string().trim().min(1, "Model name is required"),
  clientModelName: z.string().trim().min(1, "Client model name is required"),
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

const createSchema = modelSchema.extend({
  providerId: z.string().uuid("Provider is required"),
});

function asBody(req: unknown): Record<string, unknown> {
  return (req as { body?: Record<string, unknown> }).body ?? {};
}

function toValues(data: z.infer<typeof modelSchema>) {
  return {
    upstreamModelId: data.upstreamModelId,
    clientModelName: data.clientModelName,
    costIn: data.costIn.toFixed(6),
    costCache: data.costCache.toFixed(6),
    costOut: data.costOut.toFixed(6),
    priority: data.priority,
    supportsText: data.supportsText,
    supportsImage: data.supportsImage,
    enabled: data.enabled,
    status: data.status,
  };
}

async function renderModels(reply: FastifyReply, error?: string) {
  const [items, providerList, settings] = await Promise.all([
    listAllProviderModels(),
    listProviders(),
    getPricingSettings(),
  ]);
  const html = modelsPage(
    providerList.map((p) => ({ id: p.id, name: p.name })),
    items,
    Number(settings.profitPercent),
  );
  reply.type("text/html").send(
    error ? html.replace("</dialog>", `<p class="error">${error}</p></dialog>`) : html,
  );
}

export async function registerModelRoutes(app: FastifyInstance) {
  app.get("/models", { preHandler: requireAdmin }, async (_req, reply) => {
    await renderModels(reply);
  });

  app.post("/settings/profit", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = z.coerce.number().min(0, "Profit must be >= 0").safeParse(asBody(req).profitPercent);
    if (!parsed.success) {
      reply.redirect("/models");
      return;
    }
    await updateProfitPercent(parsed.data.toFixed(4));
    reply.redirect("/models");
  });

  app.post("/models", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = createSchema.safeParse(asBody(req));
    if (!parsed.success) {
      await renderModels(reply, "Invalid input. Check all fields.");
      return;
    }

    const provider = await getProvider(parsed.data.providerId);
    if (!provider) {
      reply.code(404).send("Provider not found");
      return;
    }

    try {
      await createProviderModel(parsed.data.providerId, toValues(parsed.data));
      await upsertClientModel(
        parsed.data.clientModelName,
        parsed.data.supportsText,
        parsed.data.supportsImageInput,
        parsed.data.supportsImageGeneration,
      );
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        await renderModels(reply, "That model already exists for this provider.");
        return;
      }
      throw err;
    }

    reply.redirect("/models");
  });

  app.post("/models/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const existing = await getProviderModel(id);
    if (!existing) {
      reply.code(404).send("Not found");
      return;
    }

    const parsed = modelSchema.safeParse(asBody(req));
    if (!parsed.success) {
      reply.code(400).send("Invalid input");
      return;
    }

    try {
      await updateProviderModel(id, toValues(parsed.data));
      await upsertClientModel(
        parsed.data.clientModelName,
        parsed.data.supportsText,
        parsed.data.supportsImageInput,
        parsed.data.supportsImageGeneration,
      );
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply.code(409).send("That model already exists for this provider");
        return;
      }
      throw err;
    }

    reply.redirect("/models");
  });

  app.post("/models/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deleteProviderModel(id);
    reply.redirect("/models");
  });
}