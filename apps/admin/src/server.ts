import { config } from "@ai-router/core/config";
import { recoverStalePendingRequests } from "@ai-router/core/completion";
import { buildApp } from "./app";

await recoverStalePendingRequests();
const app = await buildApp();
await app.listen({ port: config.ADMIN_PORT, host: "0.0.0.0" });
console.log(`Admin site: http://localhost:${config.ADMIN_PORT}`);