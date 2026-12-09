import { getWalletSummary } from "@ai-router/core/accounting";
import { getUserUsageStats, listUserRequests } from "@ai-router/core/completion";
import { findUserById } from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";
import { requireAuth } from "../auth";
import { dashboardPage, loginPage, walletPage } from "../ui";

export async function registerPageRoutes(app: FastifyInstance) {
  app.get("/login", async (req, reply) => {
    const query = req.query as { error?: string; registered?: string } | undefined;
    reply
      .type("text/html")
      .send(loginPage(query?.error === "1", query?.registered === "1"));
  });

  app.get("/api/me", { preHandler: requireAuth }, async (req, reply) => {
    const summary = await getWalletSummary(req.user.sub);
    reply.send({ email: req.user.email, balance: summary.balance });
  });

  app.get("/api/usage/stats", { preHandler: requireAuth }, async (req, reply) => {
    const period = (req.query as { period?: string } | undefined)?.period ?? "month";
    reply.send(await getUserUsageStats(req.user.sub, period));
  });

  app.get("/", { preHandler: requireAuth }, async (req, reply) => {
    const user = await findUserById(req.user.sub);
    if (!user) {
      reply.redirect("/login");
      return;
    }
    const summary = await getWalletSummary(req.user.sub);
    const period = (req.query as { period?: string } | undefined)?.period ?? "month";
    const stats = await getUserUsageStats(req.user.sub, period);
    reply.type("text/html").send(
      dashboardPage(
        {
          email: user.email,
          balance: summary.balance,
          totalGranted: summary.totalGranted,
          totalSpent: stats.totalSpent.toFixed(6),
          totalRequests: stats.totalRequests,
        },
        period,
      ),
    );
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