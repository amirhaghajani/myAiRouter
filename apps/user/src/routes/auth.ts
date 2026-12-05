import { verifyPassword } from "@ai-router/core/auth";
import { config } from "@ai-router/core/config";
import { createEmailCode, verifyEmailCode } from "@ai-router/core/verification";
import { createUser, findUserByEmail, findUserById } from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { registerPage, verifyPage } from "../ui";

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

    if (config.REQUIRE_EMAIL_VERIFICATION && !user.emailVerified) {
      reply.redirect(`/verify?email=${encodeURIComponent(user.email)}`);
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

  app.get("/register", async (_req, reply) => {
    reply.type("text/html").send(registerPage());
  });

  app.post("/register", async (req, reply) => {
    const parsed = z
      .object({
        email: z.string().trim().email("ایمیل نامعتبر است"),
        password: z.string().min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد"),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.type("text/html").send(registerPage(parsed.error.issues[0]?.message));
      return;
    }

    const email = parsed.data.email.toLowerCase();
    if (await findUserByEmail(email)) {
      reply.type("text/html").send(registerPage("این ایمیل قبلاً ثبت شده است"));
      return;
    }

    const user = await createUser({
      email,
      password: parsed.data.password,
      isAdmin: false,
      emailVerified: !config.REQUIRE_EMAIL_VERIFICATION,
    });

    if (config.REQUIRE_EMAIL_VERIFICATION) {
      await createEmailCode(user.id, email);
      reply.redirect(`/verify?email=${encodeURIComponent(email)}`);
      return;
    }

    reply.redirect("/login?registered=1");
  });

  app.get("/verify", async (req, reply) => {
    const email = (req.query as { email?: string } | undefined)?.email ?? "";
    reply.type("text/html").send(verifyPage(email));
  });

  app.post("/verify", async (req, reply) => {
    const parsed = z
      .object({ email: z.string().trim().email(), code: z.string().trim().min(1) })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.redirect("/verify?email=" + encodeURIComponent((req.body as { email?: string })?.email ?? ""));
      return;
    }

    const user = await findUserByEmail(parsed.data.email.toLowerCase());
    if (!user || !(await verifyEmailCode(user.id, parsed.data.code))) {
      reply.type("text/html").send(verifyPage(parsed.data.email, "کد نامعتبر یا منقضی است"));
      return;
    }

    reply.redirect("/login?registered=1");
  });

  app.post("/verify/resend", async (req, reply) => {
    const email = (req.body as { email?: string } | undefined)?.email?.trim().toLowerCase() ?? "";
    const user = await findUserByEmail(email);
    if (user && !user.emailVerified) {
      await createEmailCode(user.id, user.email);
    }
    reply.redirect(`/verify?email=${encodeURIComponent(email)}`);
  });
}