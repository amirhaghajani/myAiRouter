import {
  createProvider,
  deleteProvider,
  getProvider,
  listProviders,
  updateProvider,
} from "@ai-router/core/providers";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { providerFormPage, providersListPage } from "../ui";

const baseSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  baseUrl: z.string().trim().url("Base URL must be a valid URL"),
  budgetRemaining: z.coerce.number().min(0, "Budget must be >= 0"),
  currency: z.string().trim().length(3, "Currency must be 3 letters"),
  status: z.enum(["active", "disabled"]),
});

function asBody(req: unknown): Record<string, unknown> {
  return (req as { body?: Record<string, unknown> }).body ?? {};
}

export async function registerProviderRoutes(app: FastifyInstance) {
  app.get("/providers", { preHandler: requireAdmin }, async (_req, reply) => {
    const items = await listProviders();
    reply.type("text/html").send(providersListPage(items));
  });

  app.get("/providers/new", { preHandler: requireAdmin }, async (_req, reply) => {
    reply.type("text/html").send(providerFormPage(null));
  });

  app.post("/providers", { preHandler: requireAdmin }, async (req, reply) => {
    const body = asBody(req);
    const parsed = baseSchema.safeParse(body);
    if (!parsed.success) {
      reply.type("text/html").send(providerFormPage(null, "Invalid input. Check all fields."));
      return;
    }

    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!apiKey) {
      reply.type("text/html").send(providerFormPage(null, "API token is required."));
      return;
    }

    try {
      await createProvider({ ...parsed.data, apiKey });
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply.type("text/html").send(providerFormPage(null, "A provider with that name already exists."));
        return;
      }
      throw err;
    }

    reply.redirect("/providers");
  });

  app.get("/providers/:id/edit", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const provider = await getProvider(id);
    if (!provider) {
      reply.code(404).send("Not found");
      return;
    }
    reply.type("text/html").send(providerFormPage(provider));
  });

  app.post("/providers/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = asBody(req);
    const parsed = baseSchema.safeParse(body);
    if (!parsed.success) {
      reply.type("text/html").send(providerFormPage(await getProvider(id), "Invalid input. Check all fields."));
      return;
    }

    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";

    try {
      await updateProvider(id, { ...parsed.data, apiKey: apiKey || undefined });
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply.type("text/html").send(providerFormPage(await getProvider(id), "A provider with that name already exists."));
        return;
      }
      throw err;
    }

    reply.redirect("/providers");
  });

  app.post("/providers/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deleteProvider(id);
    reply.redirect("/providers");
  });
}