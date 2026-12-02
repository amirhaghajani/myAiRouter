import type { FastifyInstance } from "fastify";
import { requireAdmin } from "../auth";
import { dashboardPage, loginPage } from "../ui";

export async function registerPageRoutes(app: FastifyInstance) {
  app.get("/login", async (req, reply) => {
    const error = (req.query as { error?: string } | undefined)?.error === "1";
    reply.type("text/html").send(loginPage(error));
  });

  app.get("/", { preHandler: requireAdmin }, async (req, reply) => {
    reply.type("text/html").send(dashboardPage(req.user));
  });
}