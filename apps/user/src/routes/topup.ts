import { notifyAdmin } from "@ai-router/core/notify";
import {
  claimPaymentRequest,
  createPaymentRequest,
  listBankAccounts,
  listUserPaymentRequests,
} from "@ai-router/core/payments";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAuth } from "../auth";
import { topupPage, topupPayPage, topupPaymentPage } from "../ui";

export async function registerTopupRoutes(app: FastifyInstance) {
  app.get("/topup", { preHandler: requireAuth }, async (req, reply) => {
    const [accounts, requests] = await Promise.all([
      listBankAccounts(),
      listUserPaymentRequests(req.user.sub),
    ]);
    reply
      .type("text/html")
      .send(topupPage(accounts.filter((a) => a.enabled), requests));
  });

  app.get("/topup/:id", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const request = (await listUserPaymentRequests(req.user.sub)).find((r) => r.id === id);
    if (!request) {
      reply.code(404).send("not found");
      return;
    }
    const all = await listBankAccounts();
    const account = request.bankAccountId
      ? all.find((a) => a.id === request.bankAccountId)
      : all.find((a) => a.enabled && a.currency === request.currency);
    reply.type("text/html").send(topupPaymentPage(request, account ? [account] : []));
  });

  app.post("/api/topup", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = z
      .object({
        amount: z.coerce
          .number()
          .positive("amount must be > 0")
          .max(100, "amount must be <= 100"),
        bankAccountId: z.string().uuid("bank account is required"),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    const account = (await listBankAccounts()).find((a) => a.id === parsed.data.bankAccountId);
    if (!account || !account.enabled) {
      reply.code(400).send({ error: "selected account is not available" });
      return;
    }
    const request = await createPaymentRequest(
      req.user.sub,
      parsed.data.amount.toFixed(6),
      account.currency,
      account.id,
    );
    reply.send(request);
  });

  app.get("/topup/pay", { preHandler: requireAuth }, async (req, reply) => {
    const q = req.query as { amount?: string; bankAccountId?: string };
    const amount = Number(q.amount);
    if (!Number.isInteger(amount) || amount < 1 || amount > 100 || !q.bankAccountId) {
      reply.redirect("/topup");
      return;
    }
    const account = (await listBankAccounts()).find(
      (a) => a.id === q.bankAccountId && a.enabled,
    );
    if (!account) {
      reply.redirect("/topup");
      return;
    }
    reply.type("text/html").send(topupPayPage(amount.toFixed(6), account));
  });

  app.post("/api/topup/claim", { preHandler: requireAuth }, async (req, reply) => {
    const parsed = z
      .object({
        amount: z.coerce
          .number()
          .int("amount must be a whole number")
          .min(1, "amount must be >= 1")
          .max(100, "amount must be <= 100"),
        bankAccountId: z.string().uuid("bank account is required"),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    const account = (await listBankAccounts()).find((a) => a.id === parsed.data.bankAccountId);
    if (!account || !account.enabled) {
      reply.code(400).send({ error: "selected account is not available" });
      return;
    }
    const request = await createPaymentRequest(
      req.user.sub,
      parsed.data.amount.toFixed(6),
      "USD",
      account.id,
    );
    await claimPaymentRequest(req.user.sub, request.id, new Date());
    await notifyAdmin(
      "Payment claimed",
      `User ${req.user.sub} claims ${request.amount} ${request.currency} (ref ${request.referenceCode})`,
    );
    reply.send(request);
  });

  app.post("/api/topup/:id/claim", { preHandler: requireAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const claimed = await claimPaymentRequest(req.user.sub, id, new Date());
    if (!claimed) {
      reply.code(409).send({ error: "already claimed or not pending" });
      return;
    }
    await notifyAdmin(
      "Payment claimed",
      `User ${req.user.sub} claims ${claimed.amount} ${claimed.currency} (ref ${claimed.referenceCode})`,
    );
    reply.send({ ok: true });
  });
}