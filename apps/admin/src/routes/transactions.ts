import { listAllCreditTransactions } from "@ai-router/core/accounting";
import type { FastifyInstance } from "fastify";
import { requireAdmin } from "../auth";
import { transactionsPage } from "../ui";

export async function registerTransactionRoutes(app: FastifyInstance) {
  app.get("/transactions", { preHandler: requireAdmin }, async (_req, reply) => {
    const items = await listAllCreditTransactions();
    reply.type("text/html").send(transactionsPage(items));
  });
}