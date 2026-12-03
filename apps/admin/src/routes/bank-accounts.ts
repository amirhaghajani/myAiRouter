import {
  createBankAccount,
  deleteBankAccount,
  listBankAccounts,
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
  currency: z
    .string()
    .trim()
    .transform((v) => v || "USD")
    .refine((v) => v.length >= 1 && v.length <= 20, "currency must be 1-20 chars"),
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
    reply.type("text/html").send(bankAccountsPage(await listBankAccounts()));
  });

  app.post("/bank-accounts", { preHandler: requireAdmin }, async (req, reply) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      reply
        .code(400)
        .send({ error: "Invalid input", details: parsed.error.flatten().fieldErrors });
      return;
    }
    await createBankAccount(parsed.data);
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
    await updateBankAccount(id, parsed.data);
    reply.redirect("/bank-accounts");
  });

  app.post("/bank-accounts/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    await deleteBankAccount(id);
    reply.redirect("/bank-accounts");
  });
}