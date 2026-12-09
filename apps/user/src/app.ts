import cookie from "@fastify/cookie";
import formbody from "@fastify/formbody";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import { config } from "@ai-router/core/config";
import { ensureDatabase } from "@ai-router/core/ensure-db";
import Fastify from "fastify";
import { registerAuthRoutes } from "./routes/auth";
import { registerCatalogRoutes } from "./routes/catalog";
import { registerCompletionRoutes } from "./routes/completions";
import { registerChatRoutes } from "./routes/chat";
import { registerKeyRoutes } from "./routes/keys";
import { registerTopupRoutes } from "./routes/topup";
import { registerFileRoutes } from "./routes/files";
import { registerImageRoutes } from "./routes/images";
import { registerPageRoutes } from "./routes/pages";

export async function buildApp() {
  await ensureDatabase();

  const app = Fastify({ logger: true });

  await app.register(cookie);
  await app.register(jwt, {
    secret: config.JWT_SECRET,
    cookie: { cookieName: "token", signed: false },
  });
  await app.register(formbody);
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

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
  await app.register(registerCatalogRoutes);
  await app.register(registerCompletionRoutes);
  await app.register(registerChatRoutes);
  await app.register(registerKeyRoutes);
  await app.register(registerTopupRoutes);
  await app.register(registerFileRoutes);
  await app.register(registerImageRoutes);

  return app;
}