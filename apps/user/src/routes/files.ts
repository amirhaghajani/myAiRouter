import { getChatFile, readChatFile, saveChatFile } from "@ai-router/core/files";
import type { FastifyInstance } from "fastify";
import { requireApiAuth } from "./chat";

export async function registerFileRoutes(app: FastifyInstance) {
  app.post("/api/files", { preHandler: requireApiAuth }, async (req, reply) => {
    const data = await req.file();
    if (!data) {
      reply.code(400).send({ error: "file is required" });
      return;
    }
    const buffer = await data.toBuffer();
    try {
      const row = await saveChatFile(req.user.sub, data.filename, buffer);
      reply.send({ id: row.id, url: `/api/files/${row.id}`, name: row.name });
    } catch (err) {
      reply.code(400).send({ error: (err as Error).message });
    }
  });

  app.get("/api/files/:id", { preHandler: requireApiAuth }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const row = await getChatFile(req.user.sub, id);
    if (!row) {
      reply.code(404).send({ error: "not found" });
      return;
    }
    const buffer = await readChatFile(row);
    reply
      .header("content-type", row.mime)
      .header("content-disposition", `inline; filename="${encodeURIComponent(row.name)}"`)
      .send(buffer);
  });
}