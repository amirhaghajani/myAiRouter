import { generateImage } from "@ai-router/core/images";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireApiKey } from "./completions";

export async function registerImageRoutes(app: FastifyInstance) {
  app.post("/v1/images/generations", { preHandler: requireApiKey }, async (req, reply) => {
    const parsed = z
      .object({
        model: z.string().trim().min(1),
        prompt: z.string().trim().min(1),
        n: z.coerce.number().int().min(1).max(4).default(1),
        size: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      reply.code(400).send({ error: "model and prompt are required" });
      return;
    }

    const result = await generateImage(
      req.user.sub,
      parsed.data.model,
      parsed.data.prompt,
      parsed.data.size,
    );
    if (result.kind === "error") {
      reply.code(result.status).send({ error: result.error });
      return;
    }

    reply.send({
      created: Math.floor(Date.now() / 1000),
      data: [{ url: result.url, revised_prompt: result.revisedPrompt }],
    });
  });
}