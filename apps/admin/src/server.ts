import { config } from "@ai-router/core/config";
import { buildApp } from "./app";

const app = await buildApp();
await app.listen({ port: config.ADMIN_PORT, host: "0.0.0.0" });
console.log(`Admin site: http://localhost:${config.ADMIN_PORT}`);