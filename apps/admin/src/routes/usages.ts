import { listAllRequestsWithDetails } from "@ai-router/core/completion";
import type { FastifyInstance } from "fastify";
import { requireAdmin } from "../auth";
import { usagesPage } from "../ui";

export async function registerUsageRoutes(app: FastifyInstance) {
  app.get("/usages", { preHandler: requireAdmin }, async (_req, reply) => {
    const items = await listAllRequestsWithDetails();
    reply.type("text/html").send(usagesPage(items));
  });
}