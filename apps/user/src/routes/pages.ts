import { findUserById } from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../auth";
import { dashboardPage, loginPage } from "../ui";

export async function registerPageRoutes(app: FastifyInstance) {
  app.get("/login", async (req, reply) => {
    const error = (req.query as { error?: string } | undefined)?.error === "1";
    reply.type("text/html").send(loginPage(error));
  });

  app.get("/", { preHandler: requireAuth }, async (req, reply) => {
    const user = await findUserById(req.user.sub);
    if (!user) {
      reply.redirect("/login");
      return;
    }
    reply.type("text/html").send(dashboardPage({ email: user.email, balance: user.creditBalance }));
  });
}