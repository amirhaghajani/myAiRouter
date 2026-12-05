import { getWalletSummary } from "@ai-router/core/accounting";
import { listUserRequests } from "@ai-router/core/completion";
import { findUserById } from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../auth";
import { dashboardPage, loginPage, walletPage } from "../ui";

export async function registerPageRoutes(app: FastifyInstance) {
  app.get("/login", async (req, reply) => {
    const error = (req.query as { error?: string } | undefined)?.error === "1";
    reply.type("text/html").send(loginPage(error));
  });

  app.get("/api/me", { preHandler: requireAuth }, async (req, reply) => {
    reply.send({ email: req.user.email });
  });

  app.get("/", { preHandler: requireAuth }, async (req, reply) => {
    const user = await findUserById(req.user.sub);
    if (!user) {
      reply.redirect("/login");
      return;
    }
    const summary = await getWalletSummary(req.user.sub);
    reply
      .type("text/html")
      .send(dashboardPage({ email: user.email, balance: summary.balance }));
  });

  app.get("/wallet", { preHandler: requireAuth }, async (req, reply) => {
    const user = await findUserById(req.user.sub);
    if (!user) {
      reply.redirect("/login");
      return;
    }
    const summary = await getWalletSummary(req.user.sub);
    const usage = await listUserRequests(req.user.sub);
    const totalSpent = usage
      .filter((u) => u.status === "completed")
      .reduce((acc, u) => acc + Number(u.actualSell), 0)
      .toFixed(6);
    reply.type("text/html").send(
      walletPage({
        email: user.email,
        balance: summary.balance,
        totalGranted: summary.totalGranted,
        totalSpent,
        transactions: summary.transactions,
        usage,
      }),
    );
  });
}