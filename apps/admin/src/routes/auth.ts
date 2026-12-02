import { verifyPassword } from "@ai-router/core/auth";
import { findUserByEmail } from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post("/login", async (req, reply) => {
    const body = req.body as { email?: string; password?: string } | undefined;
    const email = body?.email?.trim().toLowerCase() ?? "";
    const password = body?.password ?? "";

    const user = await findUserByEmail(email);
    if (!user || user.status !== "active" || !verifyPassword(password, user.passwordHash)) {
      reply.redirect("/login?error=1");
      return;
    }

    const token = app.jwt.sign({ sub: user.id, email: user.email, isAdmin: user.isAdmin });
    reply.setCookie("token", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    reply.redirect("/");
  });

  app.post("/logout", async (_req, reply) => {
    reply.clearCookie("token", { path: "/" });
    reply.redirect("/login");
  });
}