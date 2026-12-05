import {
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
  listCurrencies,
  updateBankAccount,
} from "@ai-router/core/payments";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { bankAccountsPage } from "../ui";

const schema = z.object({
  bankName: z.string().trim().min(1, "bank name is required"),
  accountName: z.string().trim().min(1, "account name is required"),
  accountNumber: z.string().trim().min(1, "account number is required"),
  iban: z.string().trim().optional(),
  swift: z.string().trim().optional(),
  currencyId: z.string().uuid("currency is required"),
  paymentMethod: z
    .enum(["کارت به کارت", "رمز ارز"])
    .default("کارت به کارت"),
  description: z.string().trim().optional(),
  enabled: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
});

export async function registerBankAccountRoutes(app: FastifyInstance) {
  app.get("/bank-accounts", { preHandler: requireAdmin }, async (_req, reply) => {
    const [accounts, currencies] = await Promise.all([listBankAccounts(), listCurrencies()]);
    reply.type("text/html").send(bankAccountsPage(accounts, currencies));
  });

  app.post("/bank-accounts", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      reply
        .code(400)
        .send({ error: "Invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    const currency = (await listCurrencies()).find((c) => c.id === parsed.data.currencyId);
    if (!currency) {
      reply.code(400).send({ error: "currency not found" });
      return;
    }
    await createBankAccount({ ...parsed.data, currency: currency.code });
    reply.redirect("/bank-accounts");
  });

  app.post("/bank-accounts/:id", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      reply
        .code(400)
        .send({ error: "Invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    const currency = (await listCurrencies()).find((c) => c.id === parsed.data.currencyId);
    if (!currency) {
      reply.code(400).send({ error: "currency not found" });
      return;
    }
    await updateBankAccount(id, { ...parsed.data, currency: currency.code });
    reply.redirect("/bank-accounts");
  });

  app.post("/bank-accounts/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deleteBankAccount(id);
    reply.redirect("/bank-accounts");
  });
}