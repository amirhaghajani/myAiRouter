import {
  createCurrency,
  deleteCurrency,
  listCurrencies,
} from "@ai-router/core/payments";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { currenciesPage } from "../ui";

const schema = z.object({
  code: z.string().trim().min(1, "code is required"),
  name: z.string().trim().min(1, "name is required"),
  rate: z.coerce.number().min(0, "rate must be >= 0"),
  enabled: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export async function registerCurrencyRoutes(app: FastifyInstance) {
  app.get("/currencies", { preHandler: requireAdmin }, async (_req, reply) => {
    reply.type("text/html").send(currenciesPage(await listCurrencies()));
  });

  app.post("/currencies", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    try {
      await createCurrency({ ...parsed.data, rate: parsed.data.rate.toFixed(6) });
    } catch (err) {
      if ((err as { code?: string })?.code === "23505") {
        reply.code(409).send({ error: "currency code already exists" });
        return;
      }
      throw err;
    }
    reply.redirect("/currencies");
  });

  app.post("/currencies/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deleteCurrency(id);
    reply.redirect("/currencies");
  });
}