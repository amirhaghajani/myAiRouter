import { config } from "@ai-router/core/config";
import { recoverStalePendingRequests } from "@ai-router/core/completion";
import { buildApp } from "./app";

await recoverStalePendingRequests();
const app = await buildApp();
await app.listen({ port: config.USER_PORT, host: "0.0.0.0" });
console.log(`User site: http://localhost:${config.USER_PORT}`);