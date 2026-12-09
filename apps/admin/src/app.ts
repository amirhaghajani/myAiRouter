import cookie from "@fastify/cookie";
import formbody from "@fastify/formbody";
import jwt from "@fastify/jwt";
import { config } from "@ai-router/core/config";
import { ensureDatabase } from "@ai-router/core/ensure-db";
import Fastify from "fastify";
import { registerAuthRoutes } from "./routes/auth";
import { registerPageRoutes } from "./routes/pages";
import { registerProviderRoutes } from "./routes/providers";
import { registerProviderModelRoutes } from "./routes/provider-models";
import { registerModelRoutes } from "./routes/models";
import { registerUserRoutes } from "./routes/users";
import { registerUsageRoutes } from "./routes/usages";
import { registerTransactionRoutes } from "./routes/transactions";
import { registerBankAccountRoutes } from "./routes/bank-accounts";
import { registerPaymentRoutes } from "./routes/payments";
import { registerCurrencyRoutes } from "./routes/currencies";

export async function buildApp() {
  await ensureDatabase();

  const app = Fastify({ logger: true });

  await app.register(cookie);
  await app.register(jwt, {
    secret: config.JWT_SECRET,
    cookie: { cookieName: "token", signed: false },
  });
  await app.register(formbody);

  app.addHook("onSend", async (_req, reply, payload) => {
    reply
      .header("x-content-type-options", "nosniff")
      .header("x-frame-options", "SAMEORIGIN")
      .header("referrer-policy", "no-referrer");
    return payload;
  });

  app.get("/health", async () => ({ ok: true }));

  await app.register(registerAuthRoutes);
  await app.register(registerPageRoutes);
  await app.register(registerProviderRoutes);
  await app.register(registerProviderModelRoutes);
  await app.register(registerModelRoutes);
  await app.register(registerUserRoutes);
  await app.register(registerUsageRoutes);
  await app.register(registerTransactionRoutes);
  await app.register(registerBankAccountRoutes);
  await app.register(registerPaymentRoutes);
  await app.register(registerCurrencyRoutes);

  return app;
}