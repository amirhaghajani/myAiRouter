import { grantTestBudget } from "@ai-router/core/accounting";
import {
  countActiveAdmins,
  deleteUser,
  findUserById,
  listUsersWithStats,
  setUserStatus,
} from "@ai-router/core/users";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { usersPage } from "../ui";

export async function registerUserRoutes(app: FastifyInstance) {
  app.get("/users", { preHandler: requireAdmin }, async (_req, reply) => {
    const items = await listUsersWithStats();
    reply.type("text/html").send(usersPage(items));
  });

  app.post("/users/:id/grant", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        amount: z.coerce.number().positive("Amount must be > 0"),
        note: z.string().trim().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send("Invalid amount");
      return;
    }
    await grantTestBudget(id, parsed.data.amount.toFixed(6), parsed.data.note);
    reply.redirect("/users");
  });

  app.post("/users/:id/status", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const parsed = z.object({ status: z.enum(["active", "disabled"]) }).safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send("Invalid status");
      return;
    }

    const target = await findUserById(id);
    if (!target) {
      reply.code(404).send("Not found");
      return;
    }

    if (parsed.data.status === "disabled") {
      if (id === req.user.sub) {
        reply.code(400).send("You cannot deactivate yourself");
        return;
      }
      if (target.isAdmin && (await countActiveAdmins()) <= 1) {
        reply.code(400).send("Cannot deactivate the last admin");
        return;
      }
    }

    await setUserStatus(id, parsed.data.status);
    reply.redirect("/users");
  });

  app.post("/users/:id/delete", { preHandler: requireAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (id === req.user.sub) {
      reply.code(400).send("You cannot delete yourself");
      return;
    }
    await deleteUser(id);
    reply.redirect("/users");
  });
}