import {
  approvePaymentRequest,
  listPaymentRequests,
  rejectPaymentRequest,
} from "@ai-router/core/payments";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { paymentsPage } from "../ui";

export async function registerPaymentRoutes(app: FastifyInstance) {
  app.get("/payments", { preHandler: requireAdmin }, async (_req, reply) => {
    reply.type("text/html").send(paymentsPage(await listPaymentRequests()));
  });

  app.post("/payments/:id/approve", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        creditedAmount: z.coerce.number().min(0),
        note: z.string().trim().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send("Invalid amount");
      return;
    }
    await approvePaymentRequest(id, parsed.data.creditedAmount.toFixed(6), parsed.data.note);
    reply.redirect("/payments");
  });

  app.post("/payments/:id/reject", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const note = (req.body as { note?: string } | undefined)?.note;
    await rejectPaymentRequest(id, note);
    reply.redirect("/payments");
  });
}